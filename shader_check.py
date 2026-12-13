"""Optional Linux check: compile and link the actual GLSL ES pair using Mesa."""
import os, re, ctypes as c
from pathlib import Path
os.environ.setdefault('EGL_PLATFORM','surfaceless')
e=c.CDLL('libEGL.so.1')
g=c.CDLL('libGLESv2.so.2')
P,I=c.c_void_p,c.c_int
def egl(name,*args):
    f=getattr(e,'egl'+name)
    f.restype=P
    value=f(*args)
    if not value: raise RuntimeError(name)
    return P(value)
d=egl('GetDisplay',None)
egl('Initialize',d,None,None)
cfg=P()
egl('ChooseConfig',d,(I*5)(0x3033,1,0x3040,4,0x3038),c.byref(cfg),1,c.byref(I()))
ctx=egl('CreateContext',d,cfg,None,(I*3)(0x3098,2,0x3038))
egl('MakeCurrent',d,None,None,ctx)
program=g.glCreateProgram()
src=Path('dist/engine.js').read_text()
def check(kind,obj,flag):
    ok=I()
    getattr(g,'glGet'+kind+'iv')(obj,flag,c.byref(ok))
    if not ok.value:
        log=c.create_string_buffer(2048)
        getattr(g,'glGet'+kind+'InfoLog')(obj,2048,None,log)
        raise RuntimeError(log.value)
for name,stage in [('vert',0x8B31),('frag',0x8B30)]:
    shader=g.glCreateShader(stage)
    data=re.search('const '+name+'=`([^`]+)`',src)[1].encode()
    g.glShaderSource(shader,1,c.byref(c.c_char_p(data)),None)
    g.glCompileShader(shader)
    check('Shader',shader,0x8B81)
    g.glAttachShader(program,shader)
g.glLinkProgram(program)
check('Program',program,0x8B82)
print('GLSL ES vertex and fragment shaders compiled and linked.')
