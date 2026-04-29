const state = {
  token: localStorage.getItem("pizzaAdminToken") || "",
  products: [],
  orders: [],
  notifications: [],
  settings: null
};

const statusLabels = {
  received: "Received",
  preparing: "Preparing",
  "quality-check": "Quality Check",
  "out-for-delivery": "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled"
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function toast(message) {
  const element = $("[data-admin-toast]");
  element.textContent = message;
  element.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => element.classList.remove("show"), 2600);
}

async function api(path, options = {}) {
  const headers = options.body instanceof FormData ? {} : { "Content-Type": "application/json" };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function setAuthed(isAuthed) {
  $("[data-login-screen]").classList.toggle("is-hidden", isAuthed);
  $("[data-admin-app]").classList.toggle("is-hidden", !isAuthed);
}

async function login(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form).entries());

  try {
    const data = await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    state.token = data.token;
    localStorage.setItem("pizzaAdminToken", data.token);
    setAuthed(true);
    await loadAll();
    toast("Admin signed in");
  } catch (error) {
    toast(error.message);
  }
}

function logout() {
  state.token = "";
  localStorage.removeItem("pizzaAdminToken");
  setAuthed(false);
}

function switchPanel(name) {
  $$("[data-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === name));
  $$("[data-panel-target]").forEach((button) => button.classList.toggle("active", button.dataset.panelTarget === name));
  $("[data-panel-title]").textContent = name.charAt(0).toUpperCase() + name.slice(1);
}

async function loadDashboard() {
  const data = await api("/api/admin/dashboard");
  const stats = [
    ["Products", data.stats.productCount],
    ["Orders", data.stats.orderCount],
    ["Revenue", money(data.stats.revenue)],
    ["Unread", data.stats.unreadNotifications]
  ];

  $("[data-stats]").innerHTML = stats
    .map(([label, value]) => `<article class="stat-card"><span>${label}</span><strong>${value}</strong></article>`)
    .join("");

  $("[data-recent-orders]").innerHTML = data.recentOrders
    .map((order) => `
      <tr>
        <td>${escapeHtml(order.trackingId)}</td>
        <td>${escapeHtml(order.customer?.name || "")}</td>
        <td><span class="status-pill">${statusLabels[order.status] || order.status}</span></td>
        <td>${money(order.total)}</td>
      </tr>
    `)
    .join("");
}

async function loadProducts() {
  const data = await api("/api/products/admin");
  state.products = data.products;
  renderProducts();
}

function renderProducts() {
  const container = $("[data-products]");

  if (!state.products.length) {
    container.innerHTML = "<p>No products yet. Add your first pizza.</p>";
    return;
  }

  container.innerHTML = state.products
    .map((product) => `
      <article class="product-row">
        <img src="${escapeHtml(product.image?.url || "")}" alt="${escapeHtml(product.name)}">
        <div>
          <h3>${escapeHtml(product.name)}</h3>
          <p>${escapeHtml(product.category)} · ${money(product.price)} · ${product.isAvailable ? "Available" : "Hidden"}</p>
        </div>
        <div class="row-actions">
          <button type="button" data-edit-product="${product._id}">Edit</button>
          <button class="danger" type="button" data-delete-product="${product._id}">Delete</button>
        </div>
      </article>
    `)
    .join("");
}

function clearProductForm() {
  const form = $("[data-product-form]");
  form.reset();
  form.elements.id.value = "";
  form.elements.isAvailable.checked = true;
  $("[data-product-form-title]").textContent = "Add Product";
}

function editProduct(id) {
  const product = state.products.find((item) => item._id === id);
  if (!product) return;

  const form = $("[data-product-form]");
  form.elements.id.value = product._id;
  form.elements.name.value = product.name || "";
  form.elements.category.value = product.category || "pizza";
  form.elements.price.value = product.price || "";
  form.elements.compareAtPrice.value = product.compareAtPrice || "";
  form.elements.description.value = product.description || "";
  form.elements.imageUrl.value = product.image?.url || "";
  form.elements.badges.value = (product.badges || []).join(", ");
  form.elements.sizes.value = (product.sizes || []).join(", ");
  form.elements.crusts.value = (product.crusts || []).join(", ");
  form.elements.toppings.value = (product.toppings || []).join(", ");
  form.elements.prepTime.value = product.prepTime || 25;
  form.elements.isFeatured.checked = Boolean(product.isFeatured);
  form.elements.isAvailable.checked = Boolean(product.isAvailable);
  $("[data-product-form-title]").textContent = `Edit ${product.name}`;
  switchPanel("products");
}

async function saveProduct(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const id = form.elements.id.value;
  const formData = new FormData(form);

  formData.set("isFeatured", form.elements.isFeatured.checked ? "true" : "false");
  formData.set("isAvailable", form.elements.isAvailable.checked ? "true" : "false");

  if (!form.elements.image.files.length) {
    formData.delete("image");
  }

  try {
    await api(id ? `/api/products/admin/${id}` : "/api/products/admin", {
      method: id ? "PUT" : "POST",
      body: formData
    });
    clearProductForm();
    await Promise.all([loadProducts(), loadDashboard(), loadNotifications()]);
    toast("Product saved");
  } catch (error) {
    toast(error.message);
  }
}

async function deleteProduct(id) {
  if (!confirm("Delete this product?")) return;

  try {
    await api(`/api/products/admin/${id}`, { method: "DELETE" });
    await Promise.all([loadProducts(), loadDashboard(), loadNotifications()]);
    toast("Product deleted");
  } catch (error) {
    toast(error.message);
  }
}

async function loadOrders() {
  const data = await api("/api/orders/admin");
  state.orders = data.orders;
  renderOrders();
}

function renderOrders() {
  const rows = state.orders
    .map((order) => {
      const itemCount = (order.items || []).reduce((sum, item) => sum + item.quantity, 0);
      const options = Object.entries(statusLabels)
        .map(([value, label]) => `<option value="${value}" ${order.status === value ? "selected" : ""}>${label}</option>`)
        .join("");

      return `
        <tr>
          <td>${escapeHtml(order.trackingId)}</td>
          <td>${escapeHtml(order.customer?.name || "")}<br><small>${escapeHtml(order.customer?.email || "")}</small></td>
          <td>${itemCount} item${itemCount === 1 ? "" : "s"}</td>
          <td>${escapeHtml(order.paymentMethod)}<br><small>${escapeHtml(order.paymentStatus)}</small></td>
          <td><select data-order-status="${order._id}">${options}</select></td>
          <td>${money(order.total)}</td>
          <td><button class="danger" type="button" data-delete-order="${order._id}">Delete</button></td>
        </tr>
      `;
    })
    .join("");

  $("[data-orders]").innerHTML = rows || `<tr><td colspan="7">No orders yet.</td></tr>`;
}

async function updateOrderStatus(id, status) {
  try {
    await api(`/api/orders/admin/${id}`, {
      method: "PUT",
      body: JSON.stringify({ status })
    });
    await Promise.all([loadOrders(), loadDashboard(), loadNotifications()]);
    toast("Order status updated");
  } catch (error) {
    toast(error.message);
  }
}

async function deleteOrder(id) {
  if (!confirm("Delete this order?")) return;

  try {
    await api(`/api/orders/admin/${id}`, { method: "DELETE" });
    await Promise.all([loadOrders(), loadDashboard(), loadNotifications()]);
    toast("Order deleted");
  } catch (error) {
    toast(error.message);
  }
}

async function loadNotifications() {
  const data = await api("/api/notifications");
  state.notifications = data.notifications;
  renderNotifications();
}

function renderNotifications() {
  const container = $("[data-notifications]");

  if (!state.notifications.length) {
    container.innerHTML = "<p>No notifications yet.</p>";
    return;
  }

  container.innerHTML = state.notifications
    .map((notification) => `
      <article class="notification-row">
        <div>
          <h3>${escapeHtml(notification.title)}</h3>
          <p>${escapeHtml(notification.message)}</p>
          <p>${new Date(notification.createdAt).toLocaleString()} · ${notification.isRead ? "Read" : "Unread"}</p>
        </div>
        <div class="row-actions">
          ${notification.isRead ? "" : `<button type="button" data-read-notification="${notification._id}">Mark Read</button>`}
        </div>
      </article>
    `)
    .join("");
}

async function sendNotification(event) {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.currentTarget).entries());

  try {
    await api("/api/notifications", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    event.currentTarget.reset();
    await Promise.all([loadNotifications(), loadDashboard()]);
    toast("Notification sent");
  } catch (error) {
    toast(error.message);
  }
}

async function markNotificationRead(id) {
  try {
    await api(`/api/notifications/${id}/read`, { method: "PUT" });
    await Promise.all([loadNotifications(), loadDashboard()]);
  } catch (error) {
    toast(error.message);
  }
}

async function markAllRead() {
  try {
    await api("/api/notifications/read-all", { method: "PUT" });
    await Promise.all([loadNotifications(), loadDashboard()]);
    toast("All notifications read");
  } catch (error) {
    toast(error.message);
  }
}

async function loadSettings() {
  const data = await api("/api/settings");
  state.settings = data.settings;
  const form = $("[data-settings-form]");

  Object.entries(data.settings).forEach(([key, value]) => {
    if (!form.elements[key]) return;

    if (form.elements[key].type === "checkbox") {
      form.elements[key].checked = Boolean(value);
    } else {
      form.elements[key].value = value ?? "";
    }
  });
}

async function saveSettings(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form).entries());
  payload.storeOpen = form.elements.storeOpen.checked;
  ["deliveryFee", "taxRate", "minDeliveryAmount", "deliveryMinutes"].forEach((key) => {
    payload[key] = Number(payload[key] || 0);
  });

  try {
    await api("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
    await loadSettings();
    toast("Settings saved");
  } catch (error) {
    toast(error.message);
  }
}

async function loadAll() {
  await Promise.all([
    loadDashboard(),
    loadProducts(),
    loadOrders(),
    loadNotifications(),
    loadSettings()
  ]);
}

document.addEventListener("click", (event) => {
  const panelButton = event.target.closest("[data-panel-target]");
  if (panelButton) switchPanel(panelButton.dataset.panelTarget);

  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) editProduct(editButton.dataset.editProduct);

  const deleteProductButton = event.target.closest("[data-delete-product]");
  if (deleteProductButton) deleteProduct(deleteProductButton.dataset.deleteProduct);

  const deleteOrderButton = event.target.closest("[data-delete-order]");
  if (deleteOrderButton) deleteOrder(deleteOrderButton.dataset.deleteOrder);

  const readButton = event.target.closest("[data-read-notification]");
  if (readButton) markNotificationRead(readButton.dataset.readNotification);
});

document.addEventListener("change", (event) => {
  const statusSelect = event.target.closest("[data-order-status]");
  if (statusSelect) updateOrderStatus(statusSelect.dataset.orderStatus, statusSelect.value);
});

$("[data-login-form]").addEventListener("submit", login);
$("[data-logout]").addEventListener("click", logout);
$("[data-product-form]").addEventListener("submit", saveProduct);
$("[data-notification-form]").addEventListener("submit", sendNotification);
$("[data-settings-form]").addEventListener("submit", saveSettings);
$("[data-clear-product]").addEventListener("click", clearProductForm);
$("[data-load-products]").addEventListener("click", loadProducts);
$("[data-load-orders]").addEventListener("click", loadOrders);
$("[data-refresh]").addEventListener("click", loadAll);
$("[data-mark-all-read]").addEventListener("click", markAllRead);

if (state.token) {
  setAuthed(true);
  loadAll().catch((error) => {
    toast(error.message);
    logout();
  });
} else {
  setAuthed(false);
}

window.setInterval(() => {
  if (state.token) {
    loadNotifications().catch(() => {});
  }
}, 20000);
