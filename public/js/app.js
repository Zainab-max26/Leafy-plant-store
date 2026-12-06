
const API = "/api";

const money = n => "Rs. " + Number(n).toLocaleString("en-PK");
const $ = id => document.getElementById(id);

let products = [];
let cart = [];
let detailQty = 1;
let selectedDetailProduct = null;

try {
    cart = JSON.parse(localStorage.getItem("leafyCart") || "[]");
    if (!Array.isArray(cart)) cart = [];
} catch {
    cart = [];
}

let timer;
let searchTimer;

// Toast message
function toast(msg) {
    const el = $("toast");
    if (!el) return;

    el.textContent = msg;
    el.classList.add("show");

    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove("show"), 2200);
}

// Safe event listener
function listen(id, event, callback) {
    const el = $(id);
    if (el) el.addEventListener(event, callback);
}

// Get selected filters
function filter(name) {
    return document.querySelector(
        `input[name="${name}"]:checked`
    )?.value || "";
}

// Load products
async function load() {
    const productBox = $("products");
    if (!productBox) return;

    const q = new URLSearchParams({
        search: $("search")?.value || "",
        size: filter("size"),
        category: filter("category"),
        sort: $("sort")?.value || "default"
    });

    productBox.innerHTML = "<p>Loading plants...</p>";

    try {
        const response = await fetch(`${API}/products?${q}`);

        if (!response.ok) {
            throw new Error("Products could not be loaded.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Invalid product data.");
        }

        products = data;
        render();
        drawCart();

    } catch (error) {
        console.error(error);
        productBox.innerHTML =
            "<p>Cannot load plants. Please check the server.</p>";
    }
}

// Display plants
function render() {
    const box = $("products");
    if (!box) return;

    if ($("resultCount")) {
        $("resultCount").textContent =
            `${products.length} plants found`;
    }

    if (!products.length) {
        box.innerHTML = "<p>No plants found. Clear filters.</p>";
        return;
    }

    box.innerHTML = products.map(p => `
        <article class="card">

            <div class="photo">
                <img
                    src="${p.image || ""}"
                    alt="${p.name}"
                    loading="lazy"
                    data-details="${p.id}"
                    onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1501004318641-b39e6451bec6?w=700&q=85';"
                >
            </div>

            <div class="cardbody">
                <h3 data-details="${p.id}" class="clickable">
                    ${p.name}
                </h3>

                <p class="desc">
                    ${p.description || ""}
                </p>

                <span class="price">${money(p.price)}</span>

                ${p.old_price ? `
                    <span class="old">${money(p.old_price)}</span>
                ` : ""}

                <button class="add" data-add="${p.id}">
                    ADD TO CART
                </button>

                <button class="view-details" data-details="${p.id}">
                    VIEW DETAILS
                </button>
            </div>

        </article>
    `).join("");
}

// Show product details
function showProduct(id) {
    const p = products.find(x => Number(x.id) === Number(id));

    if (!p) {
        toast("Product not found.");
        return;
    }

    const details = $("productDetails");
    const modal = $("productModal");

    if (!details || !modal) {
        toast("Product detail section is missing in index.html.");
        console.error("Missing #productDetails or #productModal");
        return;
    }

    selectedDetailProduct = p;
    detailQty = 1;

    renderProductDetails();

    modal.classList.add("show");
}

// Render details and quantity
function renderProductDetails() {
    const details = $("productDetails");
    const p = selectedDetailProduct;

    if (!details || !p) return;

    const total = Number(p.price) * detailQty;

    details.innerHTML = `
        <div class="product-detail-layout">

            <div>
                <img
                    class="product-detail-image"
                    src="${p.image || ""}"
                    alt="${p.name}"
                    onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1501004318641-b39e6451bec6?w=700&q=85';"
                >
            </div>

            <div class="product-detail-info">

                <p class="product-detail-category">
                    ${p.category || "Indoor Plant"}
                </p>

                <h2>${p.name}</h2>

                <div class="product-detail-price">
                    ${money(p.price)}
                </div>

                <div class="product-detail-size">
                    Plant size:
                    <b>${p.size || "Not specified"}</b>
                </div>

                <p>
                    ${p.description || "Beautiful plant for your home."}
                </p>

                <h4>Select Quantity</h4>

                <div class="detail-quantity">
                    <button type="button" data-detail-dec>−</button>

                    <span>${detailQty}</span>

                    <button type="button" data-detail-inc>+</button>
                </div>

                <div class="detail-total">
                    Total: <strong>${money(total)}</strong>
                </div>

                <button
                    class="product-detail-add"
                    data-detail-add="${p.id}"
                >
                    ADD ${detailQty} TO CART
                </button>

            </div>
        </div>
    `;
}

// Close product details
function closeProduct() {
    $("productModal")?.classList.remove("show");
    selectedDetailProduct = null;
}

listen("productModalClose", "click", closeProduct);

listen("productModal", "click", e => {
    if (e.target.id === "productModal") {
        closeProduct();
    }
});

// Save cart
function saveCart() {
    localStorage.setItem("leafyCart", JSON.stringify(cart));
    drawCart();
}

// Add product with selected quantity
function add(id, quantity = 1) {
    id = Number(id);
    quantity = Math.max(1, Number(quantity) || 1);

    const item = cart.find(x => Number(x.id) === id);

    if (item) {
        item.qty += quantity;
    } else {
        cart.push({ id, qty: quantity });
    }

    saveCart();
    toast("Plant added to cart!");
}

// Display cart
function drawCart() {
    const count = $("cartCount");
    const itemsBox = $("cartItems");

    if (count) {
        count.textContent = cart.reduce(
            (sum, item) => sum + Number(item.qty), 0
        );
    }

    let total = 0;

    if (itemsBox) {
        itemsBox.innerHTML = cart.map(item => {
            const p = products.find(
                x => Number(x.id) === Number(item.id)
            );

            if (!p) return "";

            total += Number(p.price) * item.qty;

            return `
                <div class="cartrow">
                    <img src="${p.image || ""}" alt="${p.name}">

                    <div>
                        <b>${p.name}</b>
                        <p>${money(p.price)} × ${item.qty}</p>

                        <button data-dec="${p.id}">−</button>
                        <button data-inc="${p.id}">+</button>
                    </div>

                    <button data-remove="${p.id}">
                        Remove
                    </button>
                </div>
            `;
        }).join("") || "<p>Your cart is empty.</p>";
    }

    if ($("subtotal")) {
        $("subtotal").textContent = money(total);
    }
}

// Product card click events
listen("products", "click", e => {
    const addButton = e.target.closest("[data-add]");
    const detailItem = e.target.closest("[data-details]");

    if (addButton) {
        add(addButton.dataset.add);
        return;
    }

    if (detailItem) {
        showProduct(detailItem.dataset.details);
    }
});

// Product detail quantity and Add to Cart events
listen("productDetails", "click", e => {
    if (!selectedDetailProduct) return;

    const inc = e.target.closest("[data-detail-inc]");
    const dec = e.target.closest("[data-detail-dec]");
    const addButton = e.target.closest("[data-detail-add]");

    if (inc) {
        detailQty++;
        renderProductDetails();
        return;
    }

    if (dec) {
        if (detailQty > 1) {
            detailQty--;
            renderProductDetails();
        }
        return;
    }

    if (addButton) {
        add(selectedDetailProduct.id, detailQty);
        closeProduct();
    }
});

// Cart buttons
listen("cartItems", "click", e => {
    const inc = e.target.closest("[data-inc]");
    const dec = e.target.closest("[data-dec]");
    const rem = e.target.closest("[data-remove]");

    if (inc) {
        const item = cart.find(
            x => Number(x.id) === Number(inc.dataset.inc)
        );
        if (item) item.qty++;
    }

    if (dec) {
        const item = cart.find(
            x => Number(x.id) === Number(dec.dataset.dec)
        );

        if (item) {
            item.qty--;
            if (item.qty < 1) {
                cart = cart.filter(x => x !== item);
            }
        }
    }

    if (rem) {
        cart = cart.filter(
            x => Number(x.id) !== Number(rem.dataset.remove)
        );
    }

    saveCart();
});

// Search
listen("search", "input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(load, 300);
});

// Filters
document.querySelectorAll(
    'input[name="size"], input[name="category"]'
).forEach(el => {
    el.addEventListener("change", load);
});

// Sorting
listen("sort", "change", load);

// Clear filters
listen("clear", "click", () => {
    if ($("search")) $("search").value = "";
    if ($("sort")) $("sort").value = "default";

    const size = document.querySelector(
        'input[name="size"][value=""]'
    );

    const category = document.querySelector(
        'input[name="category"][value=""]'
    );

    if (size) size.checked = true;
    if (category) category.checked = true;

    load();
});

// Search focus
listen("searchFocus", "click", () => {
    $("search")?.focus();
});

// Wishlist
listen("wishView", "click", () => {
    toast("Wishlist feature coming soon!");
});

// Cart drawer
function openCart() {
    $("drawer")?.classList.add("open");
    $("shade")?.classList.add("show");
}

function closeCart() {
    $("drawer")?.classList.remove("open");
    $("shade")?.classList.remove("show");
}

listen("cartOpen", "click", openCart);
listen("cartClose", "click", closeCart);
listen("shade", "click", closeCart);

// Checkout open
listen("checkoutOpen", "click", () => {
    if (!cart.length) {
        toast("Your cart is empty.");
        return;
    }

    closeCart();
    $("modal")?.classList.add("show");
});

listen("modalClose", "click", () => {
    $("modal")?.classList.remove("show");
});

// Checkout form
const checkoutForm = $("checkoutForm");

if (checkoutForm) {
    checkoutForm.addEventListener("submit", async e => {
        e.preventDefault();

        const form = e.currentTarget;
        const fd = new FormData(form);
        const button = form.querySelector(
            'button[type="submit"]'
        );

        if (button) {
            button.disabled = true;
            button.textContent = "Saving...";
        }

        try {
            const response = await fetch(`${API}/orders`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    customerName: fd.get("customerName"),
                    email: fd.get("email"),
                    address: fd.get("address"),
                    items: cart.map(x => ({
                        productId: x.id,
                        quantity: x.qty
                    }))
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Order failed.");
            }

            if ($("message")) {
                $("message").textContent =
                    `Order #${result.orderId} saved. Total: ${money(result.total)}. Thank you!`;
            }

            cart = [];
            saveCart();
            form.reset();

            setTimeout(() => {
                $("modal")?.classList.remove("show");
            }, 2500);

        } catch (error) {
            if ($("message")) {
                $("message").textContent =
                    error.message || "Order failed.";
            }
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Place order";
            }
        }
    });
}

// Start website
load();
drawCart();
