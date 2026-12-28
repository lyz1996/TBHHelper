"""Load the adapted Frida script and call read-only RPC methods only."""
import json, sys, time
import frida

PID = int(sys.argv[1])
SCRIPT = r'D:/LYZ/TBHHelper-main/TBHHelper-main/maintenance/direct-connect/auto_synthesis_frida.js'
CALLS = sys.argv[2:] or ['status', 'checkmainthread', 'getinventoryrows', 'getcorrosionpollution', 'scanboxes']

session = frida.attach(PID)
script = session.create_script(open(SCRIPT, encoding='utf-8').read())
logs = []

def on_message(msg, data):
    if msg['type'] == 'send':
        p = msg['payload']
        if isinstance(p, dict) and p.get('type') == 'auto_synthesis_log':
            logs.append(p.get('text', ''))
        elif isinstance(p, dict) and p.get('type') == 'auto_synthesis_trace_setup':
            pass
    elif msg['type'] == 'error':
        print('SCRIPT ERROR:', msg.get('description'), flush=True)

script.on('message', on_message)
script.load()
print('=== SCRIPT LOADED ===', flush=True)
for t in logs[-10:]:
    print('LOG', t, flush=True)

for name in CALLS:
    try:
        raw = getattr(script.exports_sync, name)()
    except Exception as e:
        print('RPC', name, 'ERROR', str(e)[:400], flush=True)
        continue
    text = str(raw)
    try:
        obj = json.loads(text)
        if name == 'getinventoryrows':
            print('RPC', name, 'status=', obj.get('status'), 'items=', len(obj.get('items', [])),
                  'used=', obj.get('used'), 'capacity=', obj.get('capacity'),
                  'sample=', obj.get('items', [])[:2], flush=True)
        elif name == 'status':
            print('RPC', name, 'scriptBuild=', obj.get('scriptBuild'),
                  'running=', obj.get('running'),
                  'automationFeatureErrors=', obj.get('automationFeatureErrors'), flush=True)
        else:
            print('RPC', name, text[:900], flush=True)
    except Exception:
        print('RPC', name, text[:600], flush=True)

print('=== LOG TAIL ===', flush=True)
for t in logs[-20:]:
    print('LOG', t, flush=True)
session.detach()
