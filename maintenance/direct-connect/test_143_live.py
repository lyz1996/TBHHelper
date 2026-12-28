"""Controlled live test for 1.4.3 auto open boxes / corrosion."""
import json, sys, time
import frida

PID = int(sys.argv[1])
MODE = sys.argv[2]  # 'boxes' or 'corrosion'
SECONDS = int(sys.argv[3]) if len(sys.argv) > 3 else 20
SCRIPT = r'D:/LYZ/TBHHelper-main/TBHHelper-main/maintenance/direct-connect/auto_synthesis_frida.js'
CFG_PATH = r'D:/LYZ/TBHHelper-v1.3.85-win-x64/TBHHelper-v1.3.85-win-x64/auto_synthesis_config.json'

cfg = json.load(open(CFG_PATH, encoding='utf-8'))
cfg['autoOpenBoxes'] = MODE == 'boxes'
cfg['autoCorrosion'] = MODE == 'corrosion'
cfg['mainEnabled'] = False
cfg['autoDepositUnsynthable'] = False
cfg['autoTradeShip'] = False
cfg['autoBoss'] = False
cfg['autoHalloweenEvent'] = False
cfg['autoPlagueMapEnabled'] = False
cfg['showDropPreview'] = False

session = frida.attach(PID)
script = session.create_script(open(SCRIPT, encoding='utf-8').read())
events = []

def on_message(msg, data):
    if msg['type'] == 'send':
        p = msg['payload']
        if isinstance(p, dict):
            t = p.get('type', '')
            if t == 'auto_synthesis_log' or 'corrosion' in t or 'box' in t or 'automation' in t:
                line = json.dumps(p, ensure_ascii=False)
                events.append(line)
                print('EVENT', line[:500], flush=True)
    elif msg['type'] == 'error':
        print('SCRIPT ERROR', msg.get('description'), flush=True)

script.on('message', on_message)
script.load()
print('=== LOADED, starting mode', MODE, '===', flush=True)
try:
    res = script.exports_sync.start(json.dumps(cfg, ensure_ascii=False))
    print('START', str(res)[:1000], flush=True)
    if MODE == 'boxes':
        print('OPENBOXES 1', str(script.exports_sync.openboxes())[:500], flush=True)
        time.sleep(2.5)
        print('OPENBOXES 2', str(script.exports_sync.openboxes())[:500], flush=True)
    if MODE == 'corrosion':
        print('DIAG', str(script.exports_sync.getcorrosiondiagnostics())[:1500], flush=True)
except Exception as e:
    print('START ERROR', str(e)[:1000], flush=True)

deadline = time.time() + SECONDS
while time.time() < deadline:
    try:
        st = script.exports_sync.status()
        s = json.loads(st)
        print('STATUS', json.dumps({k: s.get(k) for k in [
            'running', 'g_lastBoxOpenResult', 'g_corrosionLastResult',
            'automationFeatureErrors', 'cyclePhase', 'activeAutomationAction',
            'corrosionCount', 'boxCount'] if k in s}, ensure_ascii=False), flush=True)
        for k in ['lastBoxOpenResult', 'corrosionLastResult', 'autoCorrosion', 'corrosionCount',
                  'boxAttemptCount', 'boxOpenCount', 'lastBoxCount', 'automationFeatureErrors']:
            if k in s:
                print('  ', k, '=', json.dumps(s[k], ensure_ascii=False)[:400], flush=True)
    except Exception as e:
        print('STATUS ERROR', str(e)[:300], flush=True)
    time.sleep(3)

try:
    print('STOP', str(script.exports_sync.stop())[:400], flush=True)
except Exception as e:
    print('STOP ERROR', str(e)[:300], flush=True)
session.detach()
