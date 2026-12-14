const SUPABASE_URL = "https://cbksbxmzeqefbdqzbprn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ay7pcgnrEUzJLZLvMg5zMA_gaSVKusR";

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
);

const app = document.queryElementById("app");
const adminLink = document.getElementById("admin-link");

function escapeHtml(value = "") {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(value));
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function isAdmin() {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.app_metadata?.role === "festival_admin";
}

async function loadPublicPosts() {
  const { data, error } = await supabase
    .from("festival_news")
    .select("id,title,slug,summary,category,featured_image_url,published_at")
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

async function renderPublicList() {
  app.innerHTML = '<h1 class="page-title">Festival News</h1><div class="posts-grid"></div>';
  try {
    const posts = await loadPublicPosts();
    const grid = app.querySelector(".posts-grid");
    if (!posts.length) {
      grid.outerHTML = '<div class="empty">No festival news has been published yet.</div>';
      return;
    }

    grid.innerHTML = posts.map((post) => `
      <a class="post-card" href="#post/${encodeURIComponent(post.slug)}">
        ${post.featured_image_url
          ? `<img src="${escapeHtml(post.featured_image_url)}" alt="" />`
          : '<div class="post-placeholder">NEWS</div>'}
        <div class="post-card-body">
          <span class="category">${escapeHtml(post.category || "Festival")}</span>
          <h2>${escapeHtml(post.title)}</h2>
          <p>${escapeHtml(post.summary || "")}</p>
          <time class="date">${escapeHtml(formatDate(post.published_at))}</time>
        </div>
      </a>
    `).join("");
  } catch (error) {
    app.innerHTML = `<h1 class="page-title">Festival News</h1><div class="empty">${escapeHtml(error.message)}</div>`;
  }
}

async function renderPost(slug) {
  app.innerHTML = '<div class="empty">Loading...</div>';
  const { data, error } = await supabase
    .from("festival_news")
    .select("title,summary,body,category,featured_image_url,published_at")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();

  if (error || !data) {
    app.innerHTML = '<div class="empty">This news story could not be found.</div>';
    return;
  }

  const paragraphs = (data.body || "")
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("");

  app.innerHTML = `
    <article class="post-detail">
      <a class="back-link" href="/">← All festival news</a>
      ${data.featured_image_url ? `<img src="${escapeHtml(data.featured_image_url)}" alt="" />` : ""}
      <span class="category">${escapeHtml(data.category || "Festival")}</span>
      <h1>${escapeHtml(data.title)}</h1>
      <time class="date">${escapeHtml(formatDate(data.published_at))}</time>
      <div class="post-content">${paragraphs}</div>
    </article>
  `;
}

async function renderLogin() {
  app.innerHTML = `
    <div class="login-card">
      <h1 class="page-title">Admin</h1>
      <form id="login-form">
        <div class="field"><label>Email</label><input name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label>Password</label><input name="password" type="password" required autocomplete="current-password"></div>
        <div class="message" id="login-message"></div>
        <button class="button" type="submit">SIGN IN</button>
      </form>
    </div>
  `;
  document.getElementById("login-form").onsubmit = async (event) => {
    event.preventDefault();
    const message = document.getElementById("login-message");
    const form = new FormData(event.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({
      email: form.get("email"),
      password: form.get("password"),
    });
    if (error) {
      message.textContent = error.message;
      return;
    }
    if (!(await isAdmin())) {
      await supabase.auth.signOut();
      message.textContent = "This account is not a festival administrator.";
      return;
    }
    await renderAdmin();
  };
}

async function loadAdminPosts() {
  const { data, error } = await supabase
    .from("festival_news")
    .select("id,title,slug,status,category,featured_image_url,published_at,updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function renderAdmin() {
  if (!(await isAdmin())) {
    await renderLogin();
    return;
  }

  app.innerHTML = `
    <section class="admin">
      <div class="admin-head">
        <h1>News CMS</h1>
        <div>
          <button class="button" id="new-post" type="button">NEW POST</button>
          <button class="button secondary" id="sign-out" type="button">SIGN OUT</button>
        </div>
      </div>
      <div id="admin-list"></div>
    </section>
  `;

  document.getElementById("new-post").onclick = () => renderEditor();
  document.getElementById("sign-out").onclick = async () => {
    await supabase.auth.signOut();
    location.hash = "";
  };

  await refreshAdminList();
}

async function refreshAdminList() {
  const list = document.getElementById("admin-list");
  list.innerHTML = '<div class="empty">Loading posts...</div>';
  try {
    const posts = await loadAdminPosts();
    if (!posts.length) {
      list.innerHTML = '<div class="empty">No news posts yet.</div>';
      return;
    }
    list.innerHTML = posts.map((post) => `
      <article class="article-row">
        ${post.featured_image_url
          ? `<img src="${escapeHtml(post.featured_image_url)}" alt="">`
          : '<div class="post-placeholder" style="width:86px;height:64px;font-size:12px">NEWS</div>'}
        <div>
          <h3>${escapeHtml(post.title)}</h3>
          <span class="status">${escapeHtml(post.status)}</span>
          <span> · ${escapeHtml(formatDate(post.published_at || post.updated_at))}</span>
        </div>
        <div class="row-actions">
          <button class="button secondary edit-post" data-id="${post.id}" type="button">EDIT</button>
        </div>
      </article>
    `).join("");
    list.querySelectorAll(".edit-post").forEach((button) => {
      button.onclick = async () => {
        const { data } = await supabase
          .from("festival_news")
          .select("*")
          .eq("id", button.dataset.id)
          .single();
        if (data) renderEditor(data);
      };
    });
  } catch (error) {
    list.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  }
}

async function uploadImage(file) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("festival-news")
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from("festival-news").getPublicUrl(path);
  return data.publicUrl;
}

function renderEditor(post = null) {
  app.innerHTML = `
    <section class="editor">
      <h1 class="page-title">${post ? "Edit Post" : "New Post"}</h1>
      <form id="post-form">
        <div class="field"><label>Title</label><input name="title" required value="${escapeHtml(post?.title || "")}"></div>
        <div class="field"><label>Slug</label><input name="slug" value="${escapeHtml(post?.slug || "")}" placeholder="generated-from-title"></div>
        <div class="field"><label>Category</label><input name="category" value="${escapeHtml(post?.category || "Festival")}"></div>
        <div class="field"><label>Summary</label><textarea name="summary" style="min-height:90px">${escapeHtml(post?.summary || "")}</textarea></div>
        <div class="field"><label>Body</label><textarea name="body" required>${escapeHtml(post?.body || "")}</textarea></div>
        <div class="field"><label>Featured image</label><input name="image" type="file" accept="image/jpeg,image/png,image/webp"></div>
        ${post?.featured_image_url ? `<div class="field"><label>Current image</label><img src="${escapeHtml(post.featured_image_url)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:10px"></div>` : ""}
        <div class="field"><label>Status</label><select name="status"><option value="draft" ${post?.status === "draft" ? "selected" : ""}>Draft</option><option value="published" ${post?.status === "published" ? "selected" : ""}>Published</option></select></div>
        <div class="message" id="post-message"></div>
        <button class="button" type="submit">SAVE POST</button>
        <button class="button secondary" id="cancel-editor" type="button">CANCEL</button>
        ${post ? '<button class="button danger" id="delete-post" type="button">DELETE</button>' : ""}
      </form>
    </section>
  `;

  document.getElementById("cancel-editor").onclick = renderAdmin;
  if (post) {
    document.getElementById("delete-post").onclick = async () => {
      if (!confirm("Delete this news post?")) return;
      const { error } = await supabase.from("festival_news").delete().eq("id", post.id);
      if (error) alert(error.message);
      else await renderAdmin();
    };
  }

  document.getElementById("post-form").onsubmit = async (event) => {
    event.preventDefault();
    const message = document.getElementById("post-message");
    const form = new FormData(event.currentTarget);
    const title = form.get("title").trim();
    const status = form.get("status");
    let featuredImageUrl = post?.featured_image_url || null;

    try {
      const image = form.get("image");
      if (image instanceof File && image.size > 0) featuredImageUrl = await uploadImage(image);
      const payload = {
        title,
        slug: form.get("slug").trim() || slugify(title),
        summary: form.get("summary").trim(),
        body: form.get("body").trim(),
        category: form.get("category").trim() || "Festival",
        featured_image_url: featuredImageUrl,
        status,
        published_at: status === "published"
          ? (post?.published_at || new Date().toISOString())
          : null,
      };

      const query = post
        ? supabase.from("festival_news").update(payload).eq("id", post.id)
        : supabase.from("festival_news").insert(payload);
      const { error } = await query;
      if (error) throw error;
      await renderAdmin();
    } catch (error) {
      message.textContent = error.message;
    }
  };
}

async function route() {
  const hash = location.hash;
  if (hash.startsWith("#admin")) {
    await renderAdmin();
    return;
  }
  if (hash.startsWith("#post/")) {
    await renderPost(decodeURIComponent(hash.slice("#post/".length)));
    return;
  }
  await renderPublicList();
}

supabase.auth.onAuthStateChange(() => {
  isAdmin().then((allowed) => { adminLink.hidden = !allowed; });
});

adminLink.onclick = () => { location.hash = "#admin"; };
window.addEventListener("hashchange", route);

isAdmin().then((allowed) => { adminLink.hidden = !allowed; });
route();
