"""Read-only capture of the 1.4.3 corrosion server request/response chain.

Usage: python capture_corrosion_143.py <pid> [seconds]
Installs Interceptor hooks only; never invokes game methods or mutates items.
"""
import json, sys, time
import frida

PID = int(sys.argv[1])
DURATION = int(sys.argv[2]) if len(sys.argv) > 2 else 180

JS = r'''
'use strict';
var GA = Process.enumerateModules().find(function (m) {
    return m.name.toLowerCase().indexOf('gameassembly') !== -1;
});
var B = GA.base;
function ptrRva(p) {
    try {
        var m = Process.findModuleByAddress(p);
        return m ? m.name + '@0x' + p.sub(m.base).toString(16).toUpperCase() : String(p);
    } catch (e) { return String(p); }
}
function mstr(p) {
    if (!p || p.isNull()) return '';
    try { return p.add(0x10).readUtf16String(); } catch (e) { return ''; }
}
function charArr(p) {
    if (!p || p.isNull()) return null;
    try {
        var n = p.add(0x18).readS32();
        if (n < 0 || n > 4000) return null;
        var s = '';
        for (var i = 0; i < n; i++) s += String.fromCharCode(p.add(0x20 + i * 2).readU16());
        return {n: n, s: s};
    } catch (e) { return null; }
}
function decryptOb(p) {
    if (!p || p.isNull()) return '';
    var ck = charArr(p.add(0x18).readPointer()), hc = charArr(p.add(0x20).readPointer());
    if (!ck || !hc) return mstr(p);
    var s = '';
    for (var i = 0; i < hc.n; i++) s += String.fromCharCode(hc.s.charCodeAt(i) ^ ck.s.charCodeAt(i % ck.n));
    return s;
}
function hook(rva, label, onEnter) {
    try {
        Interceptor.attach(B.add(rva), {
            onEnter: function (args) {
                try { onEnter(args, this); }
                catch (e) { send({event: label, hookError: String(e)}); }
            }
        });
        send({event: 'hook_installed', label: label, rva: '0x' + rva.toString(16).toUpperCase()});
    } catch (e) { send({event: 'hook_failed', label: label, error: String(e)}); }
}
// CorrosionFunctionRequest.Initialize(InventoryConsumeItem[] items, ulong[] useBoxKeyList, int cubeLev)
hook(0x9F3E00, 'CorrosionFunctionRequest.Initialize', function (args, ctx) {
    var items = [], arr = args[1];
    if (arr && !arr.isNull()) {
        var n = arr.add(0x18).readS32();
        for (var i = 0; i < Math.min(n, 64); i++) {
            var it = arr.add(0x20 + i * 8).readPointer();
            if (it && !it.isNull()) items.push({key: decryptOb(it.add(0x10).readPointer()), count: it.add(0x30).readS32()});
        }
    }
    send({event: 'request_initialize', caller: ptrRva(ctx.returnAddress), items: items,
        cubeLev: args[3].toInt32(), req: args[0].toString()});
});
// CorrosionFunction.GetParam
hook(0x9F47B0, 'CorrosionFunction.GetParam', function (args, ctx) {
    send({event: 'get_param', thisPtr: args[0].toString(), bxvi: args[0].add(0x18).readPointer().toString(),
        caller: ptrRva(ctx.returnAddress)});
});
// SteamInventoryAdapter.otp(InventoryFunction func, Action<bcv> success, Action fail)
hook(0xA32F70, 'SteamInventoryAdapter.otp', function (args, ctx) {
    send({event: 'otp', func: args[1].toString(), bxvi: args[1].add(0x18).readPointer().toString(),
        caller: ptrRva(ctx.returnAddress)});
});
// CorrosionFunctionResult.Initialize(bcu result)
hook(0x9F40F0, 'CorrosionFunctionResult.Initialize', function (args, ctx) {
    var r = args[0], out = {event: 'result_initialize', result: r.toString(), caller: ptrRva(ctx.returnAddress)};
    if (r && !r.isNull()) {
        try {
            var removed = r.add(0x68).readPointer(), counts = r.add(0x70).readPointer();
            if (removed && !removed.isNull()) {
                var n = removed.add(0x18).readS32(), arr = [];
                for (var i = 0; i < Math.min(n, 64); i++) arr.push(mstr(removed.add(0x20 + i * 8).readPointer()));
                out.removed = arr;
            }
            out.pollutionValue = r.add(0x78).readS64().toString();
            out.error = mstr(r.add(0x20).readPointer());
        } catch (e) { out.readError = String(e); }
    }
    send(out);
});
// FunctionBase.Invoke
hook(0xA0B570, 'FunctionBase.Invoke', function (args, ctx) {
    send({event: 'invoke', func: args[0].toString(), caller: ptrRva(ctx.returnAddress)});
});
send({event: 'ready', pid: Process.id, gaSize: GA.size});
'''

session = frida.attach(PID)
script = session.create_script(JS)
out_path = r'D:/LYZ/TBHHelper-main/TBHHelper-main/.workbuddy/tools/corrosion_capture.jsonl'
f = open(out_path, 'w', encoding='utf-8')

def on_message(msg, data):
    if msg['type'] == 'send':
        line = json.dumps(msg['payload'], ensure_ascii=False)
        print(line, flush=True)
        f.write(line + '\n')
        f.flush()
    else:
        print('ERR', msg, flush=True)

script.on('message', on_message)
script.load()
print('=== CAPTURE READY, waiting', DURATION, 'seconds ===', flush=True)
try:
    time.sleep(DURATION)
except KeyboardInterrupt:
    pass
session.detach()
f.close()
print('capture saved to', out_path, flush=True)
