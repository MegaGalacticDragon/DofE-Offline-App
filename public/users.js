function getAuthHeaders() {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    return {
        "Content-Type": "application/json",
        "Authorization": user && user.token ? `Bearer ${user.token}` : ""
    };
}

function checkUserManagementAccess() {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    if (!user) {
        window.location.href = "index.html";
        return false;
    }

    if (user.role !== "admin") {
        document.querySelector(".container").innerHTML =
            "<h1>Access denied</h1><p>Only admins can manage users.</p>";
        return false;
    }

    return true;
}

async function loadUsers() {
    const container = document.getElementById("usersList");
    if (!container) return;

    try {
        const response = await fetch("/api/users", {
            headers: getAuthHeaders()
        });

        if (!response.ok) {
            container.innerHTML = "<p class='error'>Could not load users.</p>";
            return;
        }

        const users = await response.json();

        container.innerHTML = users.map(user => `
        <div class="card">
          <p><strong>Name:</strong> ${user.name}</p>
          <p><strong>Email:</strong> ${user.email}</p>
          <p><strong>Role:</strong> ${user.role}</p>
          <p><strong>Created:</strong> ${new Date(user.createdAt).toLocaleString()}</p>
        </div>
      `).join("");

    } catch (error) {
        container.innerHTML = "<p class='error'>Could not load users.</p>";
    }
}

function attachUserFormHandler() {
    const form = document.getElementById("userForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const message = document.getElementById("userMessage");

        const userData = {
            name: document.getElementById("name").value,
            email: document.getElementById("email").value,
            password: document.getElementById("password").value,
            role: document.getElementById("role").value
        };

        try {
            const response = await fetch("/api/users", {
                method: "POST",
                headers: getAuthHeaders(),
                body: JSON.stringify(userData)
            });

            const result = await response.json();

            if (!response.ok) {
                message.textContent = result.message || "Could not create user.";
                message.className = "error";
                return;
            }

            message.textContent = "User created successfully.";
            message.className = "success";
            form.reset();
            loadUsers();

        } catch (error) {
            message.textContent = "Connection failed. User was not created.";
            message.className = "error";
        }
    });
}

if (checkUserManagementAccess()) {
    loadUsers();
    attachUserFormHandler();
}