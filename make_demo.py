import base64, json, re
from pathlib import Path
root = Path("web/dist")
def image(name):
    return "data:image/webp;base64," + base64.b64encode((root/name).read_bytes()).decode()
html = (root/"index.html").read_text()
products = json.loads((root/"products.json").read_text())
pics = [image(f'p{p["id"]}.webp') for p in products]
js = next((root/"assets").glob("*.js")).read_text().replace("/hero.webp", image("hero.webp"))
css = next((root/"assets").glob("*.css")).read_text()
data = "window.formaProducts="+json.dumps(products)+";window.formaPics="+json.dumps(pics)+";"
script = '<script type="module">'+data+js.replace('</script',r'<\/script')+'</script>'
html = re.sub('<script .*?</script>',lambda _:script,html)
html = re.sub('<link rel="stylesheet"[^>]*>',lambda _:'<style>'+css+'</style>',html)
Path("Forma.html").write_text(html)
