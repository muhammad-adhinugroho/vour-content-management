import os
P2 = os.environ.get('PAPERCUT_PROJECT', os.getcwd())
src = open(f'{P2}/scripts/_head.py').read() + '\n' + open(f'{P2}/scripts/plan.py').read() + '\n' + open(f'{P2}/scripts/_tail.py').read()
src = src.replace("#fx {{ position: absolute;", ".g100 {{ position: absolute; }}\n.cnt {{ position: absolute; font-family: 'Space Mono', monospace; letter-spacing: 0.06em; white-space: nowrap; }}\n#fx {{ position: absolute;")
src = src.replace("<title>Papercut band</title>", "<title>Papercut Hormozi</title>")
exec(compile(src, 'build', 'exec'))
