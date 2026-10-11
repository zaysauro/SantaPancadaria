"""Non-playable ROM graphics write/read proof; does not include or redistribute ROM data."""
import sys,zipfile,hashlib,json
from pathlib import Path
from cps1_rom_writer import combine,split,ips,apply_ips,BANKS
rom=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(rom) as z:chips=[z.read(n) for n in BANKS[0]]
base=combine(chips)
mod=bytearray(base);offset=0x2000
for i in range(32):mod[offset+i]=base[offset+i]^0x0f
modified_chips=split(mod)
assert combine(modified_chips)==bytes(mod)
assert sum(a!=b for a,b in zip(base,mod))==32
report={'status':'NON-PLAYABLE graphics write proof, NOT Bruno/Miyuki patch','changed_bank':0,'changed_bank_offsets':[offset,offset+31],'changed_bytes':32,'roundtrip':'PASS','chips':[]}
for name,original,modified in zip(BANKS[0],chips,modified_chips):
 patch=ips(original,modified)
 assert apply_ips(original,patch)==modified
 (out/(name+'.ips')).write_bytes(patch)
 report['chips'].append({'chip':name,'changed_bytes':sum(a!=b for a,b in zip(original,modified)),'patch_bytes':len(patch),'original_sha256':hashlib.sha256(original).hexdigest(),'modified_sha256':hashlib.sha256(modified).hexdigest()})
(out/'report.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
