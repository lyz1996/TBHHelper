"""Probe which inventory uids the 1.4.3 server accepts for corrosion (one at a time)."""
import sys, time
import frida

PID = int(sys.argv[1])
UIDS = sys.argv[2:]
SCRIPT = r'D:/LYZ/TBHHelper-main/TBHHelper-main/maintenance/direct-connect/auto_synthesis_frida.js'

JS = r'''
'use strict';
var GA = Process.enumerateModules().find(function(m){return m.name.toLowerCase().indexOf('gameassembly')!==-1;});
var B = GA.base;
function api(n,r,a){return new NativeFunction(GA.getExportByName(n),r,a);}
var domain=api('il2cpp_domain_get','pointer',[]);
api('il2cpp_thread_attach','pointer',['pointer'])(domain);
var getAssemblies=api('il2cpp_domain_get_assemblies','pointer',['pointer','pointer']);
var asmGetImage=api('il2cpp_assembly_get_image','pointer',['pointer']);
var imgName=api('il2cpp_image_get_name','pointer',['pointer']);
var classFromName=api('il2cpp_class_from_name','pointer',['pointer','pointer','pointer']);
var classGetMethod=api('il2cpp_class_get_method_from_name','pointer',['pointer','pointer','int']);
var classGetFields=api('il2cpp_class_get_fields','pointer',['pointer','pointer']);
var fieldGetName=api('il2cpp_field_get_name','pointer',['pointer']);
var fieldGetOffset=api('il2cpp_field_get_offset','int32',['pointer']);
var classGetStaticFieldData=api('il2cpp_class_get_static_field_data','pointer',['pointer']);
var objectNew=api('il2cpp_object_new','pointer',['pointer']);
var objectInit=api('il2cpp_runtime_object_init','void',['pointer']);
var runtimeInvoke=api('il2cpp_runtime_invoke','pointer',['pointer','pointer','pointer','pointer']);
var typeGetClassOrElement=api('il2cpp_type_get_class_or_element_class','pointer',['pointer']);
function cstr(p){return !p||p.isNull()?'':p.readCString();}
var img;
var sz=Memory.alloc(8), asms=getAssemblies(domain,sz);
for(var i=0;i<sz.readU64();i++){var im=asmGetImage(asms.add(i*8).readPointer());if(cstr(imgName(im))==='Assembly-CSharp.dll'){img=im;break;}}
function klass(ns,n){return classFromName(img,Memory.allocUtf8String(ns||''),Memory.allocUtf8String(n));}
function fields(k){var o={},it=Memory.alloc(8);while(true){var f=classGetFields(k,it);if(!f||f.isNull())break;o[cstr(fieldGetName(f))]=fieldGetOffset(f);}return o;}
function mptr(mi){return mi.readPointer();}
function charArr(p){if(!p||p.isNull())return null;var n=p.add(0x18).readS32();if(n<0||n>4000)return null;var a=[];for(var i=0;i<n;i++)a.push(p.add(0x20+i*2).readU16());return a;}
function dec(p){if(!p||p.isNull())return '';var k=charArr(p.add(0x18).readPointer()),h=charArr(p.add(0x20).readPointer());if(!k||!h||!k.length)return '';var s='';for(var i=0;i<h.length;i++)s+=String.fromCharCode(h[i]^k[i%k.length]);return s;}
var adapter=klass('TaskbarHero','SteamInventoryAdapter');
var otcMi=classGetMethod(adapter,Memory.allocUtf8String('otc'),4);
var ingInfo=klass('TaskbarHero','ExchangeIngredient');
var listClass=typeGetClassOrElement(otcMi.readPointer() && (function(){return null;})());
send({error:'never'});
'''
# Build a clean JS with param type from il2cpp_method_get_param
JS = r'''
'use strict';
var GA = Process.enumerateModules().find(function(m){return m.name.toLowerCase().indexOf('gameassembly')!==-1;});
var B = GA.base;
function api(n,r,a){return new NativeFunction(GA.getExportByName(n),r,a);}
var domain=api('il2cpp_domain_get','pointer',[]);
api('il2cpp_thread_attach','pointer',['pointer'])(domain);
var getAssemblies=api('il2cpp_domain_get_assemblies','pointer',['pointer','pointer']);
var asmGetImage=api('il2cpp_assembly_get_image','pointer',['pointer']);
var imgName=api('il2cpp_image_get_name','pointer',['pointer']);
var classFromName=api('il2cpp_class_from_name','pointer',['pointer','pointer','pointer']);
var classGetMethod=api('il2cpp_class_get_method_from_name','pointer',['pointer','pointer','int']);
var classGetFields=api('il2cpp_class_get_fields','pointer',['pointer','pointer']);
var fieldGetName=api('il2cpp_field_get_name','pointer',['pointer']);
var fieldGetOffset=api('il2cpp_field_get_offset','int32',['pointer']);
var methodGetParam=api('il2cpp_method_get_param','pointer',['pointer','uint32']);
var objectNew=api('il2cpp_object_new','pointer',['pointer']);
var objectInit=api('il2cpp_runtime_object_init','void',['pointer']);
var runtimeInvoke=api('il2cpp_runtime_invoke','pointer',['pointer','pointer','pointer','pointer']);
var typeGetClassOrElement=api('il2cpp_type_get_class_or_element_class','pointer',['pointer']);
function cstr(p){return !p||p.isNull()?'':p.readCString();}
var img;
var sz=Memory.alloc(8), asms=getAssemblies(domain,sz);
for(var i=0;i<sz.readU64();i++){var im=asmGetImage(asms.add(i*8).readPointer());if(cstr(imgName(im))==='Assembly-CSharp.dll'){img=im;break;}}
function klass(ns,n){return classFromName(img,Memory.allocUtf8String(ns||''),Memory.allocUtf8String(n));}
function fields(k){var o={},it=Memory.alloc(8);while(true){var f=classGetFields(k,it);if(!f||f.isNull())break;o[cstr(fieldGetName(f))]=fieldGetOffset(f);}return o;}
function charArr(p){if(!p||p.isNull())return null;var n=p.add(0x18).readS32();if(n<0||n>4000)return null;var a=[];for(var i=0;i<n;i++)a.push(p.add(0x20+i*2).readU16());return a;}
function dec(p){if(!p||p.isNull())return '';var k=charArr(p.add(0x18).readPointer()),h=charArr(p.add(0x20).readPointer());if(!k||!h||!k.length)return '';var s='';for(var i=0;i<h.length;i++)s+=String.fromCharCode(h[i]^k[i%k.length]);return s;}
var adapter=klass('TaskbarHero','SteamInventoryAdapter');
var otcMi=classGetMethod(adapter,Memory.allocUtf8String('otc'),4);
var ingInfo=klass('TaskbarHero','ExchangeIngredient');
var ingFields=fields(ingInfo);
var listClass=typeGetClassOrElement(methodGetParam(otcMi,0));
var listAdd=classGetMethod(listClass,Memory.allocUtf8String('Add'),1);
var resFields=fields(klass('TaskbarHero','CorrosionFunctionResult'));
var otcFn=new NativeFunction(otcMi.readPointer(),'void',['pointer','int32','pointer','pointer']);
var resultInitPtr=classGetMethod(klass('TaskbarHero','CorrosionFunctionResult'),Memory.allocUtf8String('Initialize'),1).readPointer();
var pendingUid=null;
Interceptor.attach(resultInitPtr,{
  onEnter:function(args){this.r=args[0];},
  onLeave:function(){
    try{
      var r=this.r, removed=r.add(resFields.removed).readPointer();
      var n=removed&&!removed.isNull()?removed.add(0x18).readS32():0;
      var uids=[];
      for(var i=0;i<Math.min(n,32);i++){
        var p=removed.add(0x20+i*8).readPointer();
        if(p&&!p.isNull())uids.push(p.add(0x10).readUtf16String());
      }
      send({event:'result', uid:pendingUid, removed:uids,
        pollution:r.add(resFields.pollutionValue).readS64().toString(),
        error:dec(r.add(resFields.o_error).readPointer())});
    }catch(e){send({event:'result_error', uid:pendingUid, error:String(e)});}
  }
});
rpc.exports={
  submit:function(uid){
    pendingUid=uid;
    var list=objectNew(listClass); objectInit(list);
    var ing=objectNew(ingInfo); objectInit(ing);
    var v=BigInt(String(uid));
    ing.add(ingFields.UniqueId).writeU32(Number(v&BigInt(0xffffffff)));
    ing.add(ingFields.UniqueId+4).writeU32(Number((v>>BigInt(32))&BigInt(0xffffffff)));
    ing.add(ingFields.Quantity).writeU32(1);
    var args=Memory.alloc(8), exc=Memory.alloc(8);
    args.writePointer(ing); exc.writePointer(ptr(0));
    runtimeInvoke(listAdd,list,args,exc);
    otcFn(list,100,ptr(0),ptr(0));
    return 'sent '+uid;
  }
};
send({event:'ready', otcRva:'0x'+otcMi.readPointer().sub(B).toString(16),
  listClass:String(listClass), listAdd:String(listAdd), ingClass:String(ingInfo.klass)});
'''

s = frida.attach(PID)
sc = s.create_script(JS)
sc.on('message', lambda m, d: print(m['payload'] if m['type'] == 'send' else m, flush=True))
sc.load()
for uid in UIDS:
    print('SUBMIT', uid, sc.exports_sync.submit(uid), flush=True)
    time.sleep(2.0)
s.detach()
