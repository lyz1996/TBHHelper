"""Read-only compatibility check between the Frida agent and a running TBH game.

Usage: python diagnose_game.py [pid] [--agent path/to/auto_synthesis_frida.js]
Only reads Il2Cpp metadata; does not call any game method or change game state.
"""
from __future__ import annotations

import argparse
import hashlib
import re
import sys
from pathlib import Path

import frida

PROBE_JS = r"""
'use strict';
var GA = Process.enumerateModules().find(function (m) {
    return m.name.toLowerCase().indexOf('gameassembly') !== -1;
});
if (!GA) { send({error: 'GameAssembly.dll not found'}); }
else {
    function api(n, ret, args) { return new NativeFunction(GA.getExportByName(n), ret, args); }
    var domainGet = api('il2cpp_domain_get', 'pointer', []);
    var threadAttach = api('il2cpp_thread_attach', 'pointer', ['pointer']);
    var domainAssemblies = api('il2cpp_domain_get_assemblies', 'pointer', ['pointer', 'pointer']);
    var assemblyImage = api('il2cpp_assembly_get_image', 'pointer', ['pointer']);
    var imageName = api('il2cpp_image_get_name', 'pointer', ['pointer']);
    var imageClassCount = api('il2cpp_image_get_class_count', 'int', ['pointer']);
    var imageClass = api('il2cpp_image_get_class', 'pointer', ['pointer', 'int']);
    var classGetName = api('il2cpp_class_get_name', 'pointer', ['pointer']);
    var classGetNamespace = api('il2cpp_class_get_namespace', 'pointer', ['pointer']);
    var classGetMethod = api('il2cpp_class_get_method_from_name', 'pointer', ['pointer', 'pointer', 'int']);
    var methodGetParamCount = api('il2cpp_method_get_param_count', 'uint32', ['pointer']);
    var methodGetReturnType = api('il2cpp_method_get_return_type', 'pointer', ['pointer']);
    var typeGetName = api('il2cpp_type_get_name', 'pointer', ['pointer']);
    function cstr(p) { try { return (!p || p.isNull()) ? '' : p.readCString(); } catch (e) { return ''; } }
    threadAttach(domainGet());
    var sz = Memory.alloc(8), arr = domainAssemblies(domainGet(), sz), img = null;
    for (var i = 0; i < Number(sz.readU64()); i++) {
        var im = assemblyImage(arr.add(i * Process.pointerSize).readPointer());
        if (cstr(imageName(im)) === 'Assembly-CSharp.dll') { img = im; break; }
    }
    var byName = {};
    if (img) {
        var count = imageClassCount(img);
        for (var i = 0; i < count; i++) {
            var k = imageClass(img, i);
            if (!k || k.isNull()) continue;
            var key = cstr(classGetNamespace(k)) + '.' + cstr(classGetName(k));
            byName[key] = k;
        }
    }
    var anchors = __ANCHORS__;
    var results = anchors.map(function (a) {
        var k = byName[(a.ns || '') + '.' + a.cls];
        if (!k) return {cls: a.cls, method: a.method, status: 'class_missing'};
        var m = classGetMethod(k, Memory.allocUtf8String(a.method), a.argc);
        if (!m || m.isNull()) return {cls: a.cls, method: a.method, status: 'method_missing'};
        var rva = '0x' + m.readPointer().sub(GA.base).toString(16);
        var ret = cstr(typeGetName(methodGetReturnType(m)));
        var match = rva.toLowerCase() === a.rva.toLowerCase() &&
            methodGetParamCount(m) === a.argc && ret === a.ret;
        return {cls: a.cls, method: a.method, oldRva: a.rva, newRva: rva,
                status: match ? 'match' : 'rva_changed'};
    });
    send({gaSize: GA.size, gaBase: GA.base.toString(), gaPath: GA.path,
          assemblyClassCount: Object.keys(byName).length, anchors: results});
}
"""


def parse_anchors(agent_text: str) -> tuple[int | None, list[dict]]:
    size_match = re.search(r"GAME_ASSEMBLY_VERIFIED_SIZE\s*=\s*(\d+)", agent_text)
    expected_size = int(size_match.group(1)) if size_match else None
    anchors = []
    for match in re.finditer(r"\{[^{}]*\brva\s*:\s*(0x[0-9a-fA-F]+)[^{}]*\}", agent_text):
        block = match.group(0)
        cls = re.search(r"\b(?:className|owner)\s*:\s*'([^']*)'", block)
        method = re.search(r"\b(?:methodName|name)\s*:\s*'([^']*)'", block)
        ns = re.search(r"\bnamespace\s*:\s*'([^']*)'", block)
        argc = re.search(r"\b(?:argCount|argc)\s*:\s*(\d+)", block)
        result = re.search(r"\bresult\s*:\s*'([^']*)'", block)
        if not cls or not method or not argc:
            continue
        anchors.append({
            "ns": ns.group(1) if ns else "",
            "cls": cls.group(1),
            "method": method.group(1),
            "argc": int(argc.group(1)),
            "rva": match.group(1),
            "ret": result.group(1) if result else "",
        })
    return expected_size, anchors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("pid", type=int, nargs="?", help="TaskBarHero.exe PID")
    parser.add_argument("--agent", type=Path,
                        default=Path(__file__).with_name("auto_synthesis_frida.js"))
    args = parser.parse_args()
    agent_text = args.agent.read_text(encoding="utf-8")
    expected_size, anchors = parse_anchors(agent_text)
    if not anchors:
        print("无法从 Frida 脚本解析方法锚点", file=sys.stderr)
        return 1
    pid = args.pid
    if pid is None:
        import psutil  # type: ignore
        candidates = [p.pid for p in psutil.process_iter(["name"])
                      if (p.info["name"] or "").lower() == "taskbarhero.exe"]
        if len(candidates) != 1:
            print("请显式传入 TaskBarHero.exe 的 PID", file=sys.stderr)
            return 1
        pid = candidates[0]
    session = frida.attach(pid)
    script = session.create_script(PROBE_JS.replace("__ANCHORS__", str(anchors).replace("'", '"')))
    payload: dict = {}

    def on_message(message, _data):
        if message["type"] == "send":
            payload.update(message["payload"])
        else:
            print("Frida 错误:", message.get("description"), file=sys.stderr)

    script.on("message", on_message)
    script.load()
    session.detach()
    if "error" in payload:
        print(payload["error"], file=sys.stderr)
        return 1
    ga_path = Path(payload["gaPath"])
    sha = hashlib.sha256(ga_path.read_bytes()).hexdigest()
    print(f"GameAssembly.dll: size={payload['gaSize']} sha256={sha}")
    print(f"Frida 脚本期望大小: {expected_size}")
    print(f"Assembly-CSharp 类数: {payload['assemblyClassCount']}")
    print(f"具名锚点: {len(payload['anchors'])}")
    from collections import Counter
    print("锚点状态:", dict(Counter(a["status"] for a in payload["anchors"])))
    if expected_size != payload["gaSize"]:
        print("结论: 游戏版本与助手 Frida 脚本不匹配，requireCurrentGameBuild 会拒绝连接")
    elif any(a["status"] != "match" for a in payload["anchors"]):
        print("结论: 游戏接口指纹已变化，禁止直接调用旧地址")
    else:
        print("结论: 当前游戏版本与脚本匹配")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
