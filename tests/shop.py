"""Black-box checks for a running, disposable Forma instance."""
import os, uuid, json, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

base = os.getenv("SHOP", "http://127.0.0.1:8080") + "/api/"
def call(route, data=None, token="", status=200):
    req = urllib.request.Request(base + route, json.dumps(data).encode() if data else None,
        {"Content-Type":"application/json", "Authorization":"Bearer "+token})
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            assert res.status == status
            return json.load(res)
    except urllib.error.HTTPError as err:
        assert err.code == status, (route, err.code, err.read())

creds = dict(username="shop"+uuid.uuid4().hex[:8], password=uuid.uuid4().hex)
call("orders", status=401)
token = call("register", creds)["token"]
call("register", creds, status=409)
call("login", creds)
call("login", dict(creds,password="wrongpass"), status=401)
order = dict(key=str(uuid.uuid4()), items={"0":1,"1":2}, total=1)
with ThreadPoolExecutor(2) as pool:
    a,b = pool.map(lambda _: call("orders",order,token),range(2))
assert a == b and a["total"] == 199700
call("orders",dict(order,items={"0":2}),token,409)
for items in ({"0":1.5},{"0":0},{"0":-1},{"1":11},{"99":1},{}):
    call("orders",dict(order,key=str(uuid.uuid4()),items=items),token,400)
assert call("orders",token=token)==[a]
other = call("register",dict(creds,username="b"+creds["username"]))["token"]
assert call("orders",token=other)==[]
print("OK: login, access, concurrent checkout, server pricing, validation, order history")
