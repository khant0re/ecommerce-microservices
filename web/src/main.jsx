import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  ShoppingBag,
  Heart,
  UserRound,
  X,
  Plus,
  Minus,
  Search,
  Check,
  ChevronDown,
  Headphones,
  AudioLines,
} from "lucide-react";
import "./style.css";
const live = import.meta.env.VITE_LIVE === "1";
const money = (n) => n.toLocaleString("ru-RU") + " ₸";
function saved(key, initial) {
  const [v, set] = state(
    () => JSON.parse(localStorage.getItem(key) ?? "null") ?? initial,
  );
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(v));
  }, [v]);
  return [v, set];
}
function App() {
  const [list, L] = state([]),
    [filter, F] = state("Все"),
    [sort, S] = state("default"),
    [q, Q] = state(""),
    [panel, P] = state(""),
    [error, E] = state(""),
    [busy, B] = state(false);
  const [cart, C] = saved("bag", {}),
    [fav, H] = saved("fav", []),
    [session, A] = saved(live ? "session" : "guest", null),
    [orders, O] = state([]),
    [last, T] = state(null),
    [request, R] = saved("request", null);
  const [search, Z] = state(false),
    [failed, D] = state(false);
  const open = (p) => {
    P(p);
    E("");
  };
  const api = async (path, data) => {
    const res = await fetch("/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.token } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!res.ok) {
      if (res.status === 401 && session) {
        A(null);
        P("login");
      }
      throw Error(
        {
          400: "Проверь данные",
          401: "Проверь данные входа",
          409: "Пользователь уже существует или товар закончился",
        }[res.status] || "Сервис временно недоступен",
      );
    }
    return res.json();
  };
  useEffect(() => {
    (live ? api("products") : window.formaProducts ? Promise.resolve(window.formaProducts) : fetch("/products.json").then((r) => r.json()))
      .then(L)
      .catch(() => D(true));
  }, []);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") open("");
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const rows = list.filter((p) => cart[p.id]),
    total = rows.reduce((s, p) => s + p.price * cart[p.id], 0),
    count = Object.values(cart).reduce((s, n) => s + n, 0);
  function change(id, by) {
    let c = { ...cart };
    c[id] = Math.min(10, (c[id] || 0) + by);
    if (c[id] <= 0) delete c[id];
    C(c);
    R(null);
    E("");
  }
  const shown = list
    .filter(
      (p) =>
        (filter === "Все" ||
          filter === p.type ||
          (filter === "Избранное" && fav.includes(p.id))) &&
        [p.name, p.color, p.type]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "default" ? 0 : (a.price - b.price) * (sort === "up" ? 1 : -1),
    );
  const history = async () => {
    open("orders");
    O([]);
    try {
      O(
        live
          ? await api("orders")
          : JSON.parse(localStorage.demoOrders || "[]"),
      );
    } catch (e) {
      E(e.message);
    }
  };
  async function submit(e) {
    e.preventDefault();
    B(true);
    E("");
    try {
      if (panel === "login" || panel === "register") {
        const s = await api(panel, Object.fromEntries(new FormData(e.target)));
        A(s);
        open(count ? "checkout" : "");
      } else {
        const key = request || crypto.randomUUID();
        R(key);
        const order = live
          ? await api("orders", { key, items: cart })
          : { id: key, total, status: "PAID", items: cart };
        if (!live)
          localStorage.demoOrders = JSON.stringify([
            order,
            ...JSON.parse(localStorage.demoOrders || "[]"),
          ]);
        T(order);
        C({});
        R(null);
        open("success");
      }
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  function choose(f) {
    Q("");
    F(f);
    document.querySelector("main").scrollIntoView({ behavior: "smooth" });
  }
  const add = (p) => (
    <button
      className="primary"
      onClick={() => {
        change(p.id, 1);
        open("cart");
      }}
    >
      В корзину <Plus size={18} />
    </button>
  );
  const image = (p) => <img src={window.formaPics?.[p.id] || "/p" + p.id + ".webp"} alt={p.name} />;
  const auth = panel === "register" || panel === "login";
  return (
    <>
      <header>
        <div className="wrap nav">
          <button
            className="logo"
            onClick={() => {
              F("Все");
              Q("");
              scrollTo(0, 0);
            }}
          >
            <AudioLines size={33} strokeWidth={3} />
            forma
          </button>
          <nav>
            {["Каталог", "Наушники", "Колонки", "Винил"].map((v, i) => (
              <button key={v} onClick={() => choose(i ? v : "Все")}>
                {v}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button
              aria-label="Поиск"
              onClick={() => {
                Z(!search);
                Q("");
              }}
            >
              <Search />
            </button>
            <button aria-label="Избранное" onClick={() => choose("Избранное")}>
              <Heart fill={fav.length ? "currentColor" : "none"} />
            </button>
            <button
              aria-label="Профиль"
              onClick={() => (live && !session ? open("login") : history())}
            >
              <UserRound />
            </button>
            <button
              className="bag"
              aria-label="Корзина"
              onClick={() => open("cart")}
            >
              <ShoppingBag />
              <span>Корзина</span>
              <b>{count}</b>
            </button>
          </div>
        </div>
      </header>
      <div className="wrap">
        {search && (
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              F("Все");
            }}
            placeholder="Поиск по названию, категории или цвету"
          />
        )}
        <section>
          <div className="intro">
            <small>
              <i /> FORMA / ARC ONE
            </small>
            <h1>
              Звук без <br />
              лишнего.
            </h1>
            <button
              className="primary"
              disabled={!list.length}
              onClick={() => open(list[0])}
            >
              Смотреть Arc One <ArrowUpRight size={19} />
            </button>
          </div>
          <div className="photo">
            <img src="/hero.webp" alt="Наушники Arc One" />
            <span>{money(89900)}</span>
          </div>
        </section>
        <main>
          <div className="line">
            <h2>{filter === "Избранное" ? "Избранное" : "Каталог"}</h2>
            <label>
              <select
                aria-label="Сортировка"
                value={sort}
                onChange={(e) => S(e.target.value)}
              >
                <option value="default">По умолчанию</option>
                <option value="up">Сначала дешевле</option>
                <option value="down">Сначала дороже</option>
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
          <div className="filters">
            {["Все", "Наушники", "Колонки", "Винил"].map((v) => (
              <button
                className={v === filter ? "on" : ""}
                key={v}
                onClick={() => choose(v)}
              >
                {v}
              </button>
            ))}
          </div>
          {failed ? (
            <p>
              Каталог недоступен.{" "}
              <button onClick={() => location.reload()}>Обновить</button>
            </p>
          ) : (
            !shown.length && (
              <p>
                {list.length ? "Здесь пока нет товаров" : "Загружаем каталог…"}
              </p>
            )
          )}
          <div className="grid">
            {shown.map((p) => (
              <article key={p.id}>
                <button className="product" onClick={() => open(p)}>
                  {image(p)}
                </button>
                <button
                  className="like"
                  aria-label={"Избранное " + p.name}
                  onClick={() =>
                    H(
                      fav.includes(p.id)
                        ? fav.filter((id) => id !== p.id)
                        : [...fav, p.id],
                    )
                  }
                >
                  <Heart
                    size={20}
                    fill={fav.includes(p.id) ? "#ff6334" : "none"}
                  />
                </button>
                <div className="line">
                  <div>
                    <small>
                      {p.type} · {p.color}
                    </small>
                    <h3>{p.name}</h3>
                    {money(p.price)}
                  </div>
                  <button
                    className="round"
                    aria-label={"Добавить " + p.name}
                    onClick={() => {
                      change(p.id, 1);
                      open("cart");
                    }}
                  >
                    <Plus />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </main>
        <footer>
          forma audio · {live ? "Учебный магазин" : "Локальная демонстрация"} ·
          Без реальных платежей
        </footer>
      </div>
      {panel && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) open("");
          }}
        >
          <aside role="dialog" aria-modal="true">
            <div className="line">
              <h2>
                {panel.name ||
                  {
                    cart: "Корзина",
                    checkout: "Оформление",
                    success: "Заказ принят",
                    orders: "Мои заказы",
                    login: "Вход",
                    register: "Регистрация",
                  }[panel]}
              </h2>
              <button
                className="round"
                disabled={busy}
                aria-label="Закрыть"
                onClick={() => open("")}
              >
                <X />
              </button>
            </div>
            {panel.name && (
              <>
                {image(panel)}
                <h3>{money(panel.price)}</h3>
                <p>{panel.detail}</p>
                {add(panel)}
              </>
            )}
            {panel === "cart" && !count && <p>Корзина пока пуста</p>}
            {["cart", "checkout"].includes(panel) && !!count && (
              <>
                {rows.map((p) => (
                  <div className="item" key={p.id}>
                    {image(p)}
                    <div>
                      {p.name}
                      <p>{money(p.price * cart[p.id])}</p>
                    </div>
                    <div className="qty">
                      {panel === "cart" && (
                        <button onClick={() => change(p.id, -1)}>
                          <Minus size={16} />
                        </button>
                      )}
                      {cart[p.id]}
                      {panel === "cart" && (
                        <button
                          disabled={cart[p.id] >= 10}
                          onClick={() => change(p.id, 1)}
                        >
                          <Plus size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <h3 className="line">
                  Итого <span>{money(total)}</span>
                </h3>
                {panel === "cart" ? (
                  <button
                    className="primary"
                    onClick={() =>
                      open(live && !session ? "login" : "checkout")
                    }
                  >
                    Оформить заказ <ArrowRight size={18} />
                  </button>
                ) : (
                  <form onSubmit={submit}>
                    <p>Самовывоз · Алматы</p>
                    <p>Учебный заказ. Деньги не списываются.</p>
                    <button disabled={busy} className="primary">
                      Подтвердить за {money(total)}
                    </button>
                  </form>
                )}
              </>
            )}
            {auth && (
              <form onSubmit={submit}>
                <input
                  name="username"
                  required
                  pattern="[A-Za-z0-9_]{3,32}"
                  placeholder="Логин (латиница, от 3 символов)"
                />
                <input
                  name="password"
                  type="password"
                  minLength="8"
                  maxLength="100"
                  required
                  placeholder="Пароль (от 8 символов)"
                />
                <button className="primary" disabled={busy}>
                  {panel === "login" ? "Войти" : "Создать аккаунт"}
                </button>
                <button
                  type="button"
                  onClick={() => open(panel === "login" ? "register" : "login")}
                >
                  {panel === "login"
                    ? "Зарегистрироваться"
                    : "Уже есть аккаунт"}
                </button>
              </form>
            )}
            {panel === "success" && (
              <>
                <Check size={48} />
                <p>
                  Заказ № {last.id.slice(0, 8)} · {money(last.total)}
                </p>
                <button className="primary" onClick={history}>
                  Мои заказы
                </button>
              </>
            )}
            {panel === "orders" && (
              <>
                {!orders.length && <p>Заказов пока нет</p>}
                {orders.map((o) => (
                  <div key={o.id}>
                    <h3>
                      № {o.id.slice(0, 8)} · {money(o.total)}
                    </h3>
                    <p>
                      {Object.entries(o.items)
                        .map(
                          ([id, n]) =>
                            list.find((p) => p.id == id)?.name + " × " + n,
                        )
                        .join(", ")}
                    </p>
                    <hr />
                  </div>
                ))}
                {session && (
                  <button
                    onClick={() => {
                      A(null);
                      C({});
                      R(null);
                      open("");
                    }}
                  >
                    Выйти
                  </button>
                )}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </aside>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
