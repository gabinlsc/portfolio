"""Allège une maquette USDZ (texte → binaire, texture en JPEG si c'est plus petit) et la contrôle avec les règles officielles d'OpenUSD.

    pip install usd-core pillow      puis      python3 tools/usdz.py 3d/table/quartier.usdz
Appelé par tools/build-table.cjs ; sans usd-core, la maquette marche aussi, en plus lourd.
"""
import sys
import tempfile
import zipfile
from pathlib import Path

from PIL import Image
from pxr import Sdf, Usd, UsdShade, UsdUtils, UsdValidation

maquette = Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as d:
    dossier = Path(d)
    with zipfile.ZipFile(maquette) as z:
        z.extractall(dossier)
        racine = z.namelist()[0]
    binaire = dossier / 'quartier.usdc'
    Usd.Stage.Open(str(dossier / racine)).Flatten().Export(str(binaire))                  # géométrie comprise, en binaire
    scene = Usd.Stage.Open(str(binaire))
    for prim in scene.Traverse():
        entree = UsdShade.Shader(prim).GetInput('file') if prim.IsA(UsdShade.Shader) else None
        if not entree:
            continue
        source = next(dossier.rglob(Path(entree.Get().path).name))
        jpeg = source.with_suffix('.jpg')
        if not jpeg.exists():
            Image.open(source).convert('RGB').save(jpeg, quality=90, subsampling=0)
        entree.Set(Sdf.AssetPath(min(source, jpeg, key=lambda f: f.stat().st_size).relative_to(dossier).as_posix()))
    scene.GetRootLayer().Save()
    if not UsdUtils.CreateNewUsdzPackage(str(binaire), str(maquette)):
        raise SystemExit('USDZ : la mise en paquet a échoué')
regles = UsdValidation.ValidationContext(UsdValidation.ValidationRegistry().GetOrLoadAllValidators())
fautes = [e.GetErrorAsString() for e in regles.Validate(Usd.Stage.Open(str(maquette)))]
print(f'{maquette.name} : {maquette.stat().st_size // 1024} Ko, ' + ('conforme' if not fautes else 'NON CONFORME'))
for f in fautes:
    print('  ', f)
raise SystemExit(1 if fautes else 0)
