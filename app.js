
import { supabase } from './supabase.js';

// ==========================================
// GENERAL HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[char];
    });
}

function showEmptyState(container, title, description, label = "IDEAHUB") {
    container.innerHTML = "";

    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";

    const marker = document.createElement("span");
    marker.className = "empty-state-label";
    marker.textContent = label;

    const symbol = document.createElement("div");
    symbol.className = "empty-state-symbol";
    symbol.textContent = "✳";

    const heading = document.createElement("h3");
    heading.className = "empty-state-title";
    heading.textContent = title;

    const message = document.createElement("p");
    message.className = "empty-state-description";
    message.textContent = description;

    emptyState.append(marker, symbol, heading, message);
    container.appendChild(emptyState);
}

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================

function showToast(message, type = "success") {
    const toastContainer = document.getElementById("toast-container");

    if (!toastContainer) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const icon = document.createElement("span");
    icon.className = "toast-icon";
    icon.textContent = type === "success" ? "✓" : "!";

    const text = document.createElement("span");
    text.className = "toast-message";
    text.textContent = message;

    toast.append(icon, text);
    toastContainer.appendChild(toast);

    setTimeout(function() {
        toast.classList.add("hide");

        setTimeout(function() {
            toast.remove();
        }, 300);
    }, 3000);
}

window.showToast = showToast;

// ==========================================
// AUTHENTICATION HELPERS
// ==========================================

async function getCurrentUser() {
    const { data: { session }, error } =
        await supabase.auth.getSession();

    if (error) {
        console.error("Session error:", error.message);
        return null;
    }

    return session?.user ?? null;
}

async function isAdmin() {
    const user = await getCurrentUser();

    if (!user) return false;

    const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Admin check error:", error.message);
        return false;
    }

    return data?.role === "admin";
}

// ==========================================
// EXPLORE FILTERS
// ==========================================

function applyIdeaFilters() {
    const searchInput = document.getElementById("idea-search");
    const searchTerm = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const activeCategory = document.querySelector(
        ".category-btn.active"
    );

    const selectedCategory = activeCategory
        ? activeCategory.dataset.category.toLowerCase()
        : "all";

    document.querySelectorAll("#ideas-container .idea-card")
        .forEach(function(card) {

            const categoryElement = card.querySelector(".idea-category");

            const ideaCategory = categoryElement
                ? categoryElement.textContent.trim().toLowerCase()
                : "";

            const matchesSearch = card.textContent
                .toLowerCase()
                .includes(searchTerm);

            const matchesCategory =
                selectedCategory === "all" ||
                ideaCategory === selectedCategory;

            card.style.display =
                matchesSearch && matchesCategory ? "" : "none";
        });
}

function initializeExploreControls() {

    const searchInput = document.getElementById("idea-search");

    if (searchInput && !searchInput.dataset.initialized) {
        searchInput.addEventListener("input", applyIdeaFilters);
        searchInput.dataset.initialized = "true";
    }

    // Category buttons
    document.querySelectorAll(".category-btn").forEach(function(button) {

        if (button.dataset.initialized) return;

        button.addEventListener("click", function() {

            document.querySelectorAll(".category-btn").forEach(function(btn) {
                btn.classList.remove("active");
            });

            this.classList.add("active");

            applyIdeaFilters();
        });

        button.dataset.initialized = "true";
    });

    // Sorting
    const sortSelect = document.getElementById("ideas-sort");

    if (sortSelect && !sortSelect.dataset.initialized) {

        sortSelect.addEventListener("change", function() {

            const sortType = this.value;

            const container = document.getElementById("ideas-container");

            const cards = Array.from(
                container.querySelectorAll(".idea-card")
            );

            cards.sort(function(cardA, cardB) {

                if (sortType === "newest") {
                    return new Date(cardB.dataset.createdAt) -
                           new Date(cardA.dataset.createdAt);
                }

                if (sortType === "votes") {
                    return Number(cardB.dataset.votes) -
                           Number(cardA.dataset.votes);
                }

                return 0;
            });

            cards.forEach(function(card) {
                container.appendChild(card);
            });
        });

        sortSelect.dataset.initialized = "true";
    }

    // View switcher
    document.querySelectorAll(".view-btn").forEach(function(button) {

        if (button.dataset.initialized) return;

        button.addEventListener("click", function() {

            document.querySelectorAll(".view-btn").forEach(function(btn) {
                btn.classList.remove("active");
            });

            this.classList.add("active");

            const container = document.getElementById("ideas-container");

            if (this.dataset.view === "list") {
                container.classList.add("compact-view");
            } else {
                container.classList.remove("compact-view");
            }
        });

        button.dataset.initialized = "true";
    });
}

// ==========================================
// LOAD EXPLORE IDEAS
// ==========================================

async function loadIdeas() {

    const container = document.getElementById("ideas-container");

    container.innerHTML = `
        <div class="idea-skeleton">
            <div class="skeleton-line skeleton-category"></div>
            <div class="skeleton-line skeleton-title"></div>
            <div class="skeleton-line skeleton-text"></div>
            <div class="skeleton-line skeleton-text short"></div>
        </div>

        <div class="idea-skeleton">
            <div class="skeleton-line skeleton-category"></div>
            <div class="skeleton-line skeleton-title"></div>
            <div class="skeleton-line skeleton-text"></div>
            <div class="skeleton-line skeleton-text short"></div>
        </div>

        <div class="idea-skeleton">
            <div class="skeleton-line skeleton-category"></div>
            <div class="skeleton-line skeleton-title"></div>
            <div class="skeleton-line skeleton-text"></div>
            <div class="skeleton-line skeleton-text short"></div>
        </div>
    `;

    const { data: ideas, error } = await supabase
        .from("ideas")
        .select("*")
        .eq("status", "approved")
        .order("is_pinned", { ascending: false });

    if (error) {
        console.error("Error loading ideas:", error.message);
        container.textContent = "Failed to load ideas.";
        return;
    }

    const { data: profiles, error: profilesError } = await supabase
        .from("public_profiles")
        .select("id, username");

    if (profilesError) {
        console.error("Error loading profiles:", profilesError.message);
        container.textContent = "Failed to load profiles.";
        return;
    }

    const { data: votes, error: votesError } = await supabase
        .from("votes")
        .select("idea_id, user_id");

    if (votesError) {
        console.error("Error loading votes:", votesError.message);
        container.textContent = "Failed to load votes.";
        return;
    }

    const { data: comments, error: commentsError } = await supabase
        .from("comments")
        .select("*")
        .order("created_at", { ascending: true });

    if (commentsError) {
        console.error("Error loading comments:", commentsError.message);
        container.textContent = "Failed to load comments.";
        return;
    }

    const user = await getCurrentUser();
    const admin = await isAdmin();

    container.innerHTML = "";

    if (!ideas || ideas.length === 0) {
        showEmptyState(
            container,
            "Nothing here just yet.",
            "This space is waiting for its first great idea. Be the one to start it.",
            "THE COMMUNITY"
        );
        return;
    }

    // Render Ideas
    ideas.forEach(function(idea) {

        const card = document.createElement("div");
        card.className = "idea-card";

        const author = profiles.find(function(profile) {
            return profile.id === idea.author_id;
        });

        const authorName = author ? author.username : "Unknown User";

        const ideaVotes = votes.filter(function(vote) {
            return vote.idea_id === idea.id;
        });

        const hasVoted = user && ideaVotes.some(function(vote) {
            return vote.user_id === user.id;
        });

        const ideaComments = comments.filter(function(comment) {
            return comment.idea_id === idea.id;
        });

        card.dataset.createdAt = idea.created_at;
        card.dataset.votes = ideaVotes.length;

        card.innerHTML = `
            <div class="idea-card-header">
                <span class="idea-category">
                    ${escapeHTML(idea.category || "Technology")}
                </span>
            </div>

            <h3>${escapeHTML(idea.title)}</h3>

            <p class="idea-author">
                By: ${escapeHTML(authorName)}
            </p>

            <p>${escapeHTML(idea.description)}</p>

            <p>
                Votes: <strong>${ideaVotes.length}</strong>
            </p>

            <button class="vote-btn">
                <span class="category-icon">${hasVoted ? "✓" : "↑"}</span>
                ${hasVoted ? "Remove Vote" : "Upvote"}
            </button>

            ${admin ? `
                <button class="pin-btn">
                    <span class="category-icon">⌖</span>
                    ${idea.is_pinned ? "Unpin Idea" : "Pin Idea"}
                </button>

                <button class="archive-btn">
                    <span class="category-icon">▤</span>
                    Archive Idea
                </button>
            ` : ""}

            <hr>

           
<h4 style="
    display: flex;
    align-items: center;
    gap: 9px;
">
    <svg
        width="27"
        height="27"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#A78BFA"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        style="flex-shrink: 0;"
        aria-hidden="true"
    >
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5
                 8.4 8.4 0 0 1-4-.95L3 21l1.95-5.5
                 A8.4 8.4 0 0 1 4 11.5
                 8.5 8.5 0 0 1 12.5 3
                 8.5 8.5 0 0 1 21 11.5Z"/>
        <circle cx="8.5" cy="11.5" r="0.8" fill="#A78BFA" stroke="none"/>
        <circle cx="12.5" cy="11.5" r="0.8" fill="#A78BFA" stroke="none"/>
        <circle cx="16.5" cy="11.5" r="0.8" fill="#A78BFA" stroke="none"/>
    </svg>

    <span>Comments (${ideaComments.length})</span>
</h4>


            <div class="comments-container"></div>

            <textarea
                class="comment-input"
                placeholder="Write a comment..."
            ></textarea>

            <button class="comment-btn">Post Comment</button>
        `;

        container.appendChild(card);

        // Pin / Unpin
        if (admin) {

            const pinButton = card.querySelector(".pin-btn");

            pinButton.addEventListener("click", async function() {

                const { error } = await supabase
                    .from("ideas")
                    .update({
                        is_pinned: !idea.is_pinned
                    })
                    .eq("id", idea.id);

                if (error) {
                    console.error("Pin error:", error.message);
                    showToast("Pin Error: " + error.message, "error");
                    return;
                }

                showToast(
                    idea.is_pinned
                        ? "Idea unpinned successfully!"
                        : "Idea pinned successfully!",
                    "success"
                );

                await loadIdeas();
            });

            // Archive
            const archiveButton = card.querySelector(".archive-btn");

            archiveButton.addEventListener("click", async function() {

                const confirmed = confirm(
                    "Are you sure you want to archive this idea?"
                );

                if (!confirmed) return;

                const { error } = await supabase
                    .from("ideas")
                    .update({ status: "archived" })
                    .eq("id", idea.id);

                if (error) {
                    console.error("Archive error:", error.message);
                    showToast("Failed to archive idea.", "error");
                    return;
                }

                showToast("Idea archived successfully!", "success");

                await loadIdeas();
                await loadArchivedIdeas();
            });
        }

        // Voting
        const voteButton = card.querySelector(".vote-btn");

        voteButton.addEventListener("click", async function() {

            if (!user) {
                showToast("Please login to vote.", "error");
                return;
            }

            if (hasVoted) {

                const { error } = await supabase
                    .from("votes")
                    .delete()
                    .eq("idea_id", idea.id)
                    .eq("user_id", user.id);

                if (error) {
                    console.error("Remove vote error:", error.message);
                    showToast("Failed to remove vote.", "error");
                    return;
                }

                showToast("Vote removed successfully!", "success");

            } else {

                const { error } = await supabase
                    .from("votes")
                    .insert({
                        idea_id: idea.id,
                        user_id: user.id
                    });

                if (error) {
                    console.error("Vote error:", error.message);
                    showToast("Failed to vote.", "error");
                    return;
                }

                showToast("Your vote was added!", "success");
            }

            await loadIdeas();
        });

        // Display Comments
        const commentsContainer = card.querySelector(".comments-container");

        ideaComments.forEach(function(comment) {

            const commentElement = document.createElement("div");

            const commentText = document.createElement("p");
            commentText.textContent = comment.content;

            commentElement.appendChild(commentText);

            if (user && comment.user_id === user.id) {

                const deleteButton = document.createElement("button");
                deleteButton.textContent = "Delete Comment";

                deleteButton.addEventListener("click", async function() {

                    const { error } = await supabase
                        .from("comments")
                        .delete()
                        .eq("id", comment.id)
                        .eq("user_id", user.id);

                    if (error) {
                        console.error("Delete comment error:", error.message);
                        showToast("Failed to delete comment.", "error");
                        return;
                    }

                    showToast("Comment deleted successfully!", "success");

                    await loadIdeas();
                });

                commentElement.appendChild(deleteButton);
            }

            commentsContainer.appendChild(commentElement);
        });

        // Add Comment
        const commentButton = card.querySelector(".comment-btn");

        commentButton.addEventListener("click", async function() {

            if (!user) {
                showToast("Please login to comment.", "error");
                return;
            }

            const commentInput = card.querySelector(".comment-input");
            const content = commentInput.value.trim();

            if (!content) {
                showToast("Please write a comment.", "error");
                return;
            }

            const { error } = await supabase
                .from("comments")
                .insert({
                    user_id: user.id,
                    idea_id: idea.id,
                    content: content
                });

            if (error) {
                console.error("Comment error:", error.message);
                showToast("Failed to post comment.", "error");
                return;
            }

            showToast("Comment posted successfully!", "success");

            await loadIdeas();
        });
    });

    applyIdeaFilters();

    // Apply selected sorting after rendering
    const sortSelect = document.getElementById("ideas-sort");

    if (sortSelect && sortSelect.value === "votes") {
        sortSelect.dispatchEvent(new Event("change"));
    }

    // Keep selected view
    const activeView = document.querySelector(".view-btn.active");

    if (activeView?.dataset.view === "list") {
        container.classList.add("compact-view");
    } else {
        container.classList.remove("compact-view");
    }
}

// ==========================================
// MY IDEAS
// ==========================================

async function loadMyIdeas() {

    const container = document.getElementById("my-ideas-container");
    const user = await getCurrentUser();

    if (!user) {
        showEmptyState(
            container,
            "Your space is waiting.",
            "Login to see your ideas and follow their progress.",
            "YOUR SPACE"
        );
        return;
    }

    const { data, error } = await supabase
        .from("ideas")
        .select("*")
        .eq("author_id", user.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error loading your ideas:", error.message);
        container.textContent = "Failed to load your ideas.";
        return;
    }

    container.innerHTML = "";

    if (!data || data.length === 0) {
        showEmptyState(
            container,
            "Nothing started yet.",
            "Your ideas will appear here once you share your first one.",
            "MY IDEAS"
        );
        return;
    }

    data.forEach(function(idea) {

        const card = document.createElement("div");
        card.className = "idea-card";

        card.innerHTML = `
            <h3>${escapeHTML(idea.title)}</h3>

            <p>${escapeHTML(idea.description)}</p>

            <p>
                Status: <strong>${escapeHTML(idea.status)}</strong>
            </p>

            ${idea.status === "rejected" && idea.rejection_reason
                ? `<p><strong>Rejection reason:</strong> ${escapeHTML(idea.rejection_reason)}</p>`
                : ""}

            ${idea.status === "rejected"
                ? `<button class="edit-idea-btn">Edit & Resubmit</button>`
                : ""}

            <button class="delete-idea-btn">
                <span class="category-icon">×</span>
                Delete Idea
            </button>
        `;

        container.appendChild(card);

        // Delete Own Idea
        const deleteButton = card.querySelector(".delete-idea-btn");

        deleteButton.addEventListener("click", async function() {

            const confirmed = confirm(
                "Are you sure you want to permanently delete this idea?"
            );

            if (!confirmed) return;

            const { error } = await supabase
                .from("ideas")
                .delete()
                .eq("id", idea.id)
                .eq("author_id", user.id);

            if (error) {
                console.error("Delete idea error:", error.message);
                showToast("Failed to delete idea.", "error");
                return;
            }

            showToast("Idea deleted successfully!", "success");

            await loadMyIdeas();
            await loadIdeas();

            if (await isAdmin()) {
                await loadPendingIdeas();
                await loadArchivedIdeas();
            }
        });

        // Edit & Resubmit Rejected Idea
        const editButton = card.querySelector(".edit-idea-btn");

        if (editButton) {

            editButton.addEventListener("click", async function() {

                const newTitle = prompt(
                    "Enter the new idea title:",
                    idea.title
                );

                if (newTitle === null) return;

                const cleanTitle = newTitle.trim();

                if (cleanTitle.length < 5 || cleanTitle.length > 80) {
                    showToast("Title must be between 5 and 80 characters.", "error");
                    return;
                }

                const newDescription = prompt(
                    "Enter the new idea description:",
                    idea.description
                );

                if (newDescription === null) return;

                const cleanDescription = newDescription.trim();

                if (
                    cleanDescription.length < 20 ||
                    cleanDescription.length > 1000
                ) {
                    showToast("Description must be between 20 and 1000 characters.", "error");
                    return;
                }

                const { error } = await supabase
                    .from("ideas")
                    .update({
                        title: cleanTitle,
                        description: cleanDescription,
                        status: "pending",
                        rejection_reason: null
                    })
                    .eq("id", idea.id)
                    .eq("author_id", user.id);

                if (error) {
                    console.error("Resubmit error:", error.message);
                    showToast("Failed to resubmit idea.", "error");
                    return;
                }

                showToast(
                    "Your idea has been resubmitted successfully!",
                    "success"
                );

                await loadMyIdeas();

                if (await isAdmin()) {
                    await loadPendingIdeas();
                }
            });
        }
    });
}

// ==========================================
// SUBMIT IDEA + FORM VALIDATION
// ==========================================

const form = document.getElementById("idea-form");

form.addEventListener("submit", async function(event) {

    event.preventDefault();

    const user = await getCurrentUser();

    if (!user) {
        document.getElementById("message").textContent =
            "Please login before submitting an idea.";

        showToast("Please login before submitting an idea.", "error");
        return;
    }

    const titleInput = document.getElementById("idea-title");
    const descriptionInput = document.getElementById("idea-description");
    const categoryInput = document.getElementById("idea-category");
    const message = document.getElementById("message");

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();
    const category = categoryInput.value;

    message.textContent = "";

    if (title.length < 5) {
        showToast("Title must contain at least 5 characters.", "error");
        titleInput.focus();
        return;
    }

    if (title.length > 80) {
        showToast("Title cannot exceed 80 characters.", "error");
        titleInput.focus();
        return;
    }

    if (description.length < 20) {
        showToast("Description must contain at least 20 characters.", "error");
        descriptionInput.focus();
        return;
    }

    if (description.length > 1000) {
        showToast("Description cannot exceed 1000 characters.", "error");
        descriptionInput.focus();
        return;
    }

    const allowedCategories = [
        "Technology",
        "Campus Life",
        "Creative Projects",
        "Community Impact",
        "Future Concepts"
    ];

    if (!allowedCategories.includes(category)) {
        showToast("Please select a valid category.", "error");
        categoryInput.focus();
        return;
    }

    const { data, error } = await supabase
        .from("ideas")
        .insert([{
            author_id: user.id,
            title: title,
            description: description,
            category: category
        }])
        .select();

    if (error) {
        console.error("Submit error:", error.message);
        message.textContent = error.message;
        showToast("Failed to submit your idea.", "error");
        return;
    }

    message.textContent = "Your idea was submitted successfully!";

    showToast("Your idea was submitted successfully!", "success");

    form.reset();

    console.log("New idea saved:", data);

    await loadMyIdeas();
});

// ==========================================
// UPDATE AUTH UI
// ==========================================

async function updateAuthUI() {

    const user = await getCurrentUser();

    const loginLink = document.getElementById("login-link");
    const signupLink = document.getElementById("signup-link");
    const userInfo = document.getElementById("user-info");
    const logoutButton = document.getElementById("logout-btn");

    const signupModal = document.getElementById("signup-modal");
    const loginModal = document.getElementById("login-modal");

    if (!user) {

        loginLink.hidden = false;
        signupLink.hidden = false;

        userInfo.hidden = true;
        logoutButton.hidden = true;

        return;
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError) {
        console.error("Profile loading error:", profileError.message);
    }

    loginLink.hidden = true;
    signupLink.hidden = true;

    if (signupModal) signupModal.hidden = true;
    if (loginModal) loginModal.hidden = true;

    document.body.style.overflow = "";

    userInfo.textContent =
        "Welcome, " + (profile?.username || "User");

    userInfo.hidden = false;
    logoutButton.hidden = false;
}

// ==========================================
// SIGN UP MODAL
// ==========================================

const signupModal = document.getElementById("signup-modal");
const signupLink = document.getElementById("signup-link");

function openSignupModal() {
    signupModal.hidden = false;
    document.body.style.overflow = "hidden";

    document.getElementById("signup-username").focus();
}

function closeSignupModal() {
    signupModal.hidden = true;
    document.body.style.overflow = "";
}

signupLink.addEventListener("click", function(event) {
    event.preventDefault();
    openSignupModal();
});

document.querySelectorAll("[data-close-signup]").forEach(function(element) {
    element.addEventListener("click", closeSignupModal);
});

// ==========================================
// LOGIN MODAL
// ==========================================

const loginModal = document.getElementById("login-modal");
const loginLink = document.getElementById("login-link");

function openLoginModal() {
    loginModal.hidden = false;
    document.body.style.overflow = "hidden";

    document.getElementById("login-email").focus();
}

function closeLoginModal() {
    loginModal.hidden = true;
    document.body.style.overflow = "";
}

loginLink.addEventListener("click", function(event) {
    event.preventDefault();
    openLoginModal();
});

document.querySelectorAll("[data-close-login]").forEach(function(element) {
    element.addEventListener("click", closeLoginModal);
});

// Close modals with Escape
document.addEventListener("keydown", function(event) {

    if (event.key !== "Escape") return;

    if (!loginModal.hidden) {
        closeLoginModal();
    }

    if (!signupModal.hidden) {
        closeSignupModal();
    }
});

// ==========================================
// FORGOT PASSWORD
// ==========================================

const forgotPasswordLink = document.getElementById("forgot-password-link");

if (forgotPasswordLink) {

    forgotPasswordLink.addEventListener("click", async function(event) {

        event.preventDefault();

        const email = document.getElementById("login-email").value.trim();

        if (!email) {
            showToast("Please enter your email address first.", "error");
            document.getElementById("login-email").focus();
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            showToast("Please enter a valid email address.", "error");
            return;
        }

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + "/index.html"
        });

        if (error) {
            console.error("Password reset error:", error.message);
            showToast("Failed to send reset email.", "error");
            return;
        }

        showToast(
            "If the account exists, a reset link has been sent.",
            "success"
        );
    });
}

// ==========================================
// UPDATE PASSWORD
// ==========================================

const resetPasswordForm = document.getElementById("reset-password-form");

resetPasswordForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const newPassword = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-new-password").value;
    const message = document.getElementById("reset-password-message");

    message.textContent = "";

    if (newPassword.length < 8) {
        showToast("Password must contain at least 8 characters.", "error");
        return;
    }

    if (newPassword !== confirmPassword) {
        showToast("Passwords do not match.", "error");
        return;
    }

    const { error } = await supabase.auth.updateUser({
        password: newPassword
    });

    if (error) {
        console.error("Password update error:", error.message);
        message.textContent = error.message;
        showToast("Failed to update password.", "error");
        return;
    }

    message.textContent = "Your password has been updated successfully!";

    showToast("Password updated successfully!", "success");

    resetPasswordForm.reset();

    document.getElementById("reset-password-modal").hidden = true;
    document.body.style.overflow = "";
});

// ==========================================
// SIGN UP + FORM VALIDATION
// ==========================================

const signupForm = document.getElementById("signup-form");

signupForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const usernameInput = document.getElementById("signup-username");
    const emailInput = document.getElementById("signup-email");
    const passwordInput = document.getElementById("signup-password");

    const username = usernameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (username.length < 3 || username.length > 20) {
        showToast("Username must be between 3 and 20 characters.", "error");
        usernameInput.focus();
        return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
        showToast("Please enter a valid email address.", "error");
        emailInput.focus();
        return;
    }

    if (password.length < 8) {
        showToast("Password must contain at least 8 characters.", "error");
        passwordInput.focus();
        return;
    }

    const { error } = await supabase.auth.signUp({
        email: email,
        password: password,
        options: {
            data: {
                username: username
            }
        }
    });

    if (error) {
        document.getElementById("signup-message").textContent =
            error.message;

        showToast("Signup failed: " + error.message, "error");
        return;
    }

    document.getElementById("signup-message").textContent =
        "Account created successfully!";

    showToast("Account created successfully!", "success");

    signupForm.reset();
});

// ==========================================
// LOGIN + FORM VALIDATION
// ==========================================

const loginForm = document.getElementById("login-form");

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const emailInput = document.getElementById("login-email");
    const passwordInput = document.getElementById("login-password");

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
        showToast("Please enter a valid email address.", "error");
        emailInput.focus();
        return;
    }

    if (!password.trim()) {
        showToast("Please enter your password.", "error");
        passwordInput.focus();
        return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        document.getElementById("login-message").textContent =
            error.message;

        showToast("Login failed: " + error.message, "error");
        return;
    }

    document.getElementById("login-message").textContent =
        "Login successful! Welcome to IdeaHub.";

    showToast("Login successful! Welcome to IdeaHub.", "success");

    loginForm.reset();

    await updateAuthUI();

    console.log("Logged in user:", data.user);
});

// ==========================================
// ADMIN: PENDING IDEAS
// ==========================================

async function loadPendingIdeas() {

    const container = document.getElementById("pending-ideas-container");

    if (!await isAdmin()) {
        container.innerHTML = "";
        return;
    }

    const { data, error } = await supabase
        .from("ideas")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error loading pending ideas:", error.message);
        container.textContent = "Failed to load pending ideas.";
        return;
    }

    container.innerHTML = "";

    if (!data || data.length === 0) {
        showEmptyState(
            container,
            "All caught up.",
            "There are no ideas waiting for your review right now.",
            "PENDING REVIEW"
        );
        return;
    }

    data.forEach(function(idea) {

        const card = document.createElement("div");
        card.className = "idea-card";

        card.innerHTML = `
            <h3>${escapeHTML(idea.title)}</h3>
            <p>${escapeHTML(idea.description)}</p>
            <p>Status: ${escapeHTML(idea.status)}</p>

            <button class="approve-btn">
                Approve
            </button>

            <textarea
                class="rejection-reason"
                placeholder="Write the reason for rejection..."
            ></textarea>

            <button class="reject-btn">
                Reject
            </button>
        `;

        container.appendChild(card);

        const approveButton = card.querySelector(".approve-btn");
        const rejectButton = card.querySelector(".reject-btn");

        approveButton.addEventListener("click", async function() {
            await updateIdeaStatus(idea.id, "approved");
        });

        rejectButton.addEventListener("click", async function() {

            const reason = card
                .querySelector(".rejection-reason")
                .value.trim();

            if (!reason) {
                showToast("Please write a rejection reason.", "error");
                return;
            }

            await updateIdeaStatus(idea.id, "rejected", reason);
        });
    });
}

// ==========================================
// ADMIN: ARCHIVED IDEAS
// ==========================================

async function loadArchivedIdeas() {

    const container = document.getElementById("archived-ideas-container");

    if (!await isAdmin()) {
        container.innerHTML = "";
        return;
    }

    const { data: ideas, error } = await supabase
        .from("ideas")
        .select("*")
        .eq("status", "archived")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Archived Ideas Error:", error.message);
        container.textContent = "Failed to load archived ideas.";
        return;
    }

    container.innerHTML = "";

    if (!ideas || ideas.length === 0) {
        showEmptyState(
            container,
            "No archived ideas.",
            "Ideas you archive will be collected here.",
            "ARCHIVE"
        );
        return;
    }

    ideas.forEach(function(idea) {

        const card = document.createElement("div");
        card.className = "idea-card";

        card.innerHTML = `
            <h3>${escapeHTML(idea.title)}</h3>
            <p>${escapeHTML(idea.description)}</p>

            <button class="restore-btn">
                Restore Idea
            </button>
        `;

        container.appendChild(card);

        const restoreButton = card.querySelector(".restore-btn");

        restoreButton.addEventListener("click", async function() {

            const confirmed = confirm(
                "Are you sure you want to restore this idea?"
            );

            if (!confirmed) return;

            const { error } = await supabase
                .from("ideas")
                .update({ status: "approved" })
                .eq("id", idea.id);

            if (error) {
                console.error("Restore error:", error.message);
                showToast("Failed to restore idea.", "error");
                return;
            }

            showToast("Idea restored successfully!", "success");

            await loadArchivedIdeas();
            await loadIdeas();
        });
    });
}

// ==========================================
// UPDATE IDEA STATUS
// ==========================================

async function updateIdeaStatus(ideaId, newStatus, reason = null) {

    if (!await isAdmin()) {
        showToast("You do not have permission to do this.", "error");
        return;
    }

    const { error } = await supabase
        .from("ideas")
        .update({
            status: newStatus,
            rejection_reason: reason
        })
        .eq("id", ideaId);

    if (error) {
        console.error("Update error:", error.message);
        showToast("Failed to update idea.", "error");
        return;
    }

    showToast("Idea status updated successfully!", "success");

    await loadPendingIdeas();
    await loadIdeas();
    await loadMyIdeas();
}

// ==========================================
// ADMIN DASHBOARD
// ==========================================

async function setupAdminDashboard() {

    const dashboard = document.getElementById("admin-dashboard");

    const admin = await isAdmin();

    if (admin) {
        dashboard.hidden = false;

        await loadPendingIdeas();
        await loadArchivedIdeas();

        console.log("Admin access granted!");

    } else {
        dashboard.hidden = true;
    }
}

// ==========================================
// LOGOUT
// ==========================================

const logoutButton = document.getElementById("logout-btn");

logoutButton.addEventListener("click", async function() {

    const { error } = await supabase.auth.signOut();

    if (error) {
        console.error("Logout error:", error.message);
        showToast("Failed to logout.", "error");
        return;
    }

    document.getElementById("login-message").textContent = "";

    showToast("Logged out successfully!", "success");
});

// ==========================================
// AUTH STATE LISTENER
// ==========================================

supabase.auth.onAuthStateChange(function(event, session) {

    console.log("Auth state changed:", event);

    if (event === "PASSWORD_RECOVERY") {

        const resetModal = document.getElementById("reset-password-modal");

        resetModal.hidden = false;
        document.body.style.overflow = "hidden";
    }

    setTimeout(async function() {

        await updateAuthUI();

        await loadIdeas();

        await loadMyIdeas();

        await setupAdminDashboard();

    }, 0);
});

// ==========================================
// INITIALIZE APP
// ==========================================

initializeExploreControls();

loadIdeas();
loadMyIdeas();
setupAdminDashboard();
