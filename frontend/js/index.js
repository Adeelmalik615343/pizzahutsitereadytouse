const body = document.body;
const navToggle = document.querySelector("[data-nav-toggle]");
const navLinks = document.querySelector("[data-nav]");
const navBackdrop = document.querySelector("[data-nav-backdrop]");
const toast = document.querySelector("[data-toast]");
const toastText = document.querySelector("[data-toast-text]");
const cartCount = document.querySelector("[data-cart]");
const filterButtons = document.querySelectorAll("[data-filter]");
const menuGrid = document.querySelector(".menu-grid");
const cartPanel = document.querySelector("[data-cart-panel]");
const cartBackdrop = document.querySelector("[data-cart-backdrop]");
const cartItems = document.querySelector("[data-cart-items]");
const cartTotal = document.querySelector("[data-cart-total]");
const checkoutForm = document.querySelector("[data-checkout-form]");

let toastTimer;
let cart = JSON.parse(localStorage.getItem("pizzaCart") || "[]");

function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setNavOpen(isOpen) {
  if (!navToggle || !navLinks) return;

  navLinks.classList.toggle("open", isOpen);
  body.classList.toggle("nav-open", isOpen);
  navToggle.setAttribute("aria-expanded", String(isOpen));
  navToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
}

if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navToggle.getAttribute("aria-expanded") === "true";
    setNavOpen(!isOpen);
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setNavOpen(false));
  });
}

if (navBackdrop) {
  navBackdrop.addEventListener("click", () => setNavOpen(false));
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setNavOpen(false);
    setCartOpen(false);
  }
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 860) {
    setNavOpen(false);
  }
});

function showToast(message) {
  if (!toast || !toastText) return;

  toastText.textContent = message;
  toast.classList.add("show");
  toast.setAttribute("aria-hidden", "false");

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
    toast.setAttribute("aria-hidden", "true");
  }, 2600);
}

function saveCart() {
  localStorage.setItem("pizzaCart", JSON.stringify(cart));
  updateCart();
}

function updateCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (cartCount) cartCount.textContent = String(count);
  if (cartTotal) cartTotal.textContent = money(total);

  if (!cartItems) return;

  cartItems.innerHTML = cart.length
    ? cart
        .map((item) => `
          <article class="cart-row">
            <img src="${escapeHtml(item.image || "")}" alt="${escapeHtml(item.name)}">
            <div>
              <h3>${escapeHtml(item.name)}</h3>
              <p>${money(item.price)} x ${item.quantity}</p>
            </div>
            <button type="button" data-remove-cart="${escapeHtml(item.key)}">-</button>
          </article>
        `)
        .join("")
    : `<p>Your cart is empty. Add a hot pizza first.</p>`;
}

function setCartOpen(isOpen) {
  if (!cartPanel) return;
  cartPanel.classList.toggle("open", isOpen);
  cartPanel.setAttribute("aria-hidden", String(!isOpen));
  body.classList.toggle("cart-open", isOpen);
}

function addToCart(product) {
  const key = product.id || product.name;
  const existing = cart.find((item) => item.key === key);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      key,
      productId: product.id || "",
      name: product.name,
      price: Number(product.price || 0),
      image: product.image || "",
      quantity: 1
    });
  }

  saveCart();
  showToast(`${product.name} added to cart`);
}

function productFromButton(button) {
  const card = button.closest("[data-menu-item]");
  const priceText = card?.querySelector(".item-row strong")?.textContent || "0";

  return {
    id: button.dataset.productId || "",
    name: button.dataset.add || "Item",
    price: Number(button.dataset.price || priceText.replace(/[^0-9.]/g, "")),
    image: button.dataset.image || card?.querySelector("img")?.src || ""
  };
}

document.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  if (addButton) {
    addToCart(productFromButton(addButton));
  }

  if (event.target.closest("[data-open-cart]")) {
    setCartOpen(true);
  }

  if (event.target.closest("[data-close-cart]") || event.target === cartBackdrop) {
    setCartOpen(false);
  }

  const removeButton = event.target.closest("[data-remove-cart]");
  if (removeButton) {
    const item = cart.find((entry) => entry.key === removeButton.dataset.removeCart);
    if (!item) return;
    item.quantity -= 1;
    cart = cart.filter((entry) => entry.quantity > 0);
    saveCart();
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.getAttribute("data-filter");

    filterButtons.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");

    document.querySelectorAll("[data-menu-item]").forEach((item) => {
      const shouldShow = filter === "all" || item.classList.contains(filter);
      item.classList.toggle("is-hidden", !shouldShow);
    });
  });
});

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.14 }
);

function observeReveals(root = document) {
  root.querySelectorAll(".reveal").forEach((element) => {
    revealObserver.observe(element);
  });
}

function renderProducts(products) {
  if (!menuGrid || !products.length) return;

  menuGrid.innerHTML = products
    .map((product) => `
      <article class="menu-card reveal ${escapeHtml(product.category)}" data-menu-item>
        <img src="${escapeHtml(product.image?.url || "")}" alt="${escapeHtml(product.name)}">
        <div class="menu-card-body">
          <span class="item-label">${escapeHtml((product.badges || [product.category])[0] || "Fresh")}</span>
          <h3>${escapeHtml(product.name)}</h3>
          <p>${escapeHtml(product.description)}</p>
          <div class="item-row">
            <strong>${money(product.price)}</strong>
            <button type="button"
              data-add="${escapeHtml(product.name)}"
              data-product-id="${product._id}"
              data-price="${product.price}"
              data-image="${escapeHtml(product.image?.url || "")}">
              Add
            </button>
          </div>
        </div>
      </article>
    `)
    .join("");

  observeReveals(menuGrid);
}

async function loadProducts() {
  try {
    const response = await fetch("/api/products");
    const data = await response.json();

    if (data.success && data.products.length) {
      renderProducts(data.products);
    }
  } catch (error) {
    console.warn("Using static menu cards:", error.message);
  }
}

async function loadSettings() {
  try {
    const response = await fetch("/api/settings");
    const data = await response.json();
    const settings = data.settings;

    if (!data.success || !settings) return;

    const promo = document.querySelector(".promo-strip");
    const status = document.querySelector(".panel-status");

    if (promo && settings.bannerText) promo.textContent = settings.bannerText;
    if (status) status.lastChild.textContent = ` Ready in ${settings.deliveryMinutes || 30} min`;
  } catch (error) {
    console.warn("Settings unavailable:", error.message);
  }
}

async function checkout(event) {
  event.preventDefault();

  if (!cart.length) {
    showToast("Add something to your cart first");
    return;
  }

  const method = event.submitter?.dataset.method || "stripe";
  const form = event.currentTarget;
  const details = Object.fromEntries(new FormData(form).entries());
  const payload = {
    customer: {
      name: details.name,
      email: details.email,
      phone: details.phone
    },
    address: {
      line1: details.address
    },
    items: cart,
    paymentMethod: method
  };

  try {
    if (method === "cod") {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Order failed");

      cart = [];
      saveCart();
      setCartOpen(false);
      showToast(`Order placed. Tracking: ${data.order.trackingId}`);
      form.reset();
      return;
    }

    const response = await fetch("/api/payments/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Stripe checkout failed");

    window.location.href = data.url;
  } catch (error) {
    showToast(error.message);
  }
}

async function verifyStripeReturn() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get("session_id");

  if (params.get("payment") === "cancelled") {
    showToast("Payment cancelled");
    history.replaceState(null, "", window.location.pathname);
    return;
  }

  if (!sessionId) return;

  try {
    const response = await fetch(`/api/payments/session/${sessionId}`);
    const data = await response.json();

    if (data.success && data.order) {
      cart = [];
      saveCart();
      showToast(`Payment received. Tracking: ${data.order.trackingId}`);
    }
  } catch (error) {
    showToast("Payment saved, but verification message failed");
  } finally {
    history.replaceState(null, "", window.location.pathname);
  }
}

if (checkoutForm) {
  checkoutForm.addEventListener("submit", checkout);
}

const pageSections = document.querySelectorAll("section[id]");
const navAnchors = document.querySelectorAll(".nav-links a[href^='#']");

function updateActiveNav() {
  let activeId = "";

  pageSections.forEach((section) => {
    const top = section.offsetTop - 180;
    if (window.scrollY >= top) {
      activeId = section.id;
    }
  });

  navAnchors.forEach((anchor) => {
    anchor.classList.toggle("active", anchor.getAttribute("href") === `#${activeId}`);
  });
}

window.addEventListener("scroll", updateActiveNav, { passive: true });

observeReveals();
updateCart();
updateActiveNav();
loadProducts();
loadSettings();
verifyStripeReturn();
