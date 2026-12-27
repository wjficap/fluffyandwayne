(function () {
  var POSTS_KEY = "my_local_blog_posts_v3";
  var META_KEY = "my_local_blog_meta_v6";
  var SORT_KEY = "my_local_blog_sort_v6";
  var THEME_KEY = "my_local_blog_theme_v6";

  var VALID_THEMES = {
    "theme-daylight-paper": true,
    "theme-daylight-contrast": true,
    "theme-sepia": true,
    "theme-dark-slate": true,
    "theme-dark-oled": true,
    "theme-dark-terminal": true
  };

  var DEFAULT_THEME = "theme-daylight-paper";
  var sortMode = "newest";
  var randomOrder = [];

  function safeRead(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw === null ? fallback : raw;
    } catch (e) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {}
  }

  function slugify(text) {
    var base = String(text || "post")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return (base || "post") + "-" + Date.now().toString(36);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatInline(text) {
    var out = escapeHtml(text);
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return out;
  }

  function parseMarkdown(md) {
    var lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    var html = [];
    var inList = false;
    var para = [];

    function flushPara() {
      if (para.length) {
        html.push("<p>" + formatInline(para.join(" ")) + "</p>");
        para = [];
      }
    }

    function flushList() {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      if (!trimmed) {
        flushPara();
        flushList();
        continue;
      }

      if (trimmed.indexOf("## ") === 0) {
        flushPara();
        flushList();
        html.push("<h2>" + formatInline(trimmed.slice(3)) + "</h2>");
      } else if (trimmed.indexOf("# ") === 0) {
        flushPara();
        flushList();
        html.push("<h1>" + formatInline(trimmed.slice(2)) + "</h1>");
      } else if (trimmed.indexOf("> ") === 0) {
        flushPara();
        flushList();
        html.push("<blockquote>" + formatInline(trimmed.slice(2)) + "</blockquote>");
      } else if (trimmed.indexOf("- ") === 0 || trimmed.indexOf("* ") === 0) {
        flushPara();
        if (!inList) {
          html.push("<ul>");
          inList = true;
        }
        html.push("<li>" + formatInline(trimmed.slice(2)) + "</li>");
      } else {
        flushList();
        para.push(trimmed);
      }
    }

    flushPara();
    flushList();
    return html.join("\n");
  }

  function deriveSummary(markdown) {
    var blocks = String(markdown || "").replace(/\r\n/g, "\n").split(/\n\s*\n/);
    for (var i = 0; i < blocks.length; i++) {
      var clean = blocks[i].replace(/^[#>-]+\s*/gm, "").trim();
      if (clean) {
        return clean.length > 160 ? clean.slice(0, 157) + "..." : clean;
      }
    }
    return "";
  }

  function normalizePost(raw) {
    var ts = typeof raw.timestamp === "number" && !isNaN(raw.timestamp) ? raw.timestamp : Date.now();
    var displayDate = raw.date || new Date(ts).toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric"
    });
    var md = raw.markdown || "";
    return {
      slug: raw.slug || slugify(raw.title),
      title: raw.title || "Untitled",
      tag: raw.tag || "Notes",
      date: displayDate,
      timestamp: ts,
      markdown: md,
      summary: raw.summary || deriveSummary(md)
    };
  }

  function readRawPosts() {
    try {
      var parsed = JSON.parse(safeRead(POSTS_KEY, "[]"));
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizePost);
    } catch (e) {
      return [];
    }
  }

  function writeRawPosts(posts) {
    safeWrite(POSTS_KEY, JSON.stringify(posts));
  }

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function getPosts() {
    var posts = readRawPosts();
    if (sortMode === "oldest") {
      return posts.slice().sort(function (a, b) { return a.timestamp - b.timestamp; });
    }
    if (sortMode === "random") {
      var bySlug = {};
      posts.forEach(function (p) { bySlug[p.slug] = p; });
      var ordered = [];
      randomOrder.forEach(function (slug) {
        if (bySlug[slug]) {
          ordered.push(bySlug[slug]);
          delete bySlug[slug];
        }
      });
      Object.keys(bySlug).forEach(function (slug) { ordered.push(bySlug[slug]); });
      return ordered;
    }
    return posts.slice().sort(function (a, b) { return b.timestamp - a.timestamp; });
  }

  function getPost(slug) {
    var posts = readRawPosts();
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].slug === slug) return posts[i];
    }
    return null;
  }

  function savePost(input) {
    var posts = readRawPosts();
    var existingIdx = -1;
    if (input.slug) {
      for (var i = 0; i < posts.length; i++) {
        if (posts[i].slug === input.slug) {
          existingIdx = i;
          break;
        }
      }
    }

    var post = normalizePost({
      slug: existingIdx >= 0 ? posts[existingIdx].slug : slugify(input.title),
      title: input.title,
      tag: input.tag,
      date: input.date,
      timestamp: input.timestamp,
      markdown: input.markdown,
      summary: deriveSummary(input.markdown)
    });

    if (existingIdx >= 0) {
      posts[existingIdx] = post;
    } else {
      posts.unshift(post);
      randomOrder.unshift(post.slug);
    }

    writeRawPosts(posts);
    return post;
  }

  function deletePost(slug) {
    var posts = readRawPosts().filter(function (p) { return p.slug !== slug; });
    randomOrder = randomOrder.filter(function (s) { return s !== slug; });
    writeRawPosts(posts);
  }

  function getBlogMeta() {
    try {
      var raw = JSON.parse(safeRead(META_KEY, "null"));
      if (raw && typeof raw.title === "string") {
        return {
          title: raw.title,
          tagline: typeof raw.tagline === "string" ? raw.tagline : ""
        };
      }
    } catch (e) {}
    return {
      title: "Field Notes & Updates",
      tagline: "Clean, distraction-free reading."
    };
  }

  function saveBlogMeta(title, tagline) {
    safeWrite(META_KEY, JSON.stringify({ title: title, tagline: tagline }));
  }

  function getSortMode() {
    var saved = safeRead(SORT_KEY, "");
    if (saved === "newest" || saved === "oldest" || saved === "random") {
      sortMode = saved;
    }
    return sortMode;
  }

  function setSortMode(mode) {
    if (mode !== "newest" && mode !== "oldest" && mode !== "random") {
      mode = "newest";
    }
    sortMode = mode;
    safeWrite(SORT_KEY, mode);
    if (mode === "random") {
      randomOrder = shuffleArray(readRawPosts().map(function (p) { return p.slug; }));
    }
  }

  function getTheme() {
    var saved = safeRead(THEME_KEY, "");
    if (saved && VALID_THEMES[saved]) return saved;
    return DEFAULT_THEME;
  }

  function saveTheme(themeClass) {
    var resolved = (themeClass && VALID_THEMES[themeClass]) ? themeClass : DEFAULT_THEME;
    safeWrite(THEME_KEY, resolved);
  }

  function downloadJson(filename, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportJSON() {
    downloadJson("posts.json", readRawPosts());
  }

  function parseJsonFile(file, callback) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var list = Array.isArray(data) ? data : (data && Array.isArray(data.posts) ? data.posts : null);
        if (!list) {
          callback("JSON must be an array of posts.");
          return;
        }
        callback(null, list.map(normalizePost));
      } catch (e) {
        callback("Invalid JSON file.");
      }
    };
    reader.onerror = function () { callback("Could not read file."); };
    reader.readAsText(file);
  }

  function importJSON(file, callback) {
    parseJsonFile(file, function (err, imported) {
      if (err) return callback(err);
      writeRawPosts(imported);
      randomOrder = shuffleArray(imported.map(function (p) { return p.slug; }));
      callback(null, imported.length);
    });
  }

  function appendJSON(file, callback) {
    parseJsonFile(file, function (err, imported) {
      if (err) return callback(err);
      var current = readRawPosts();
      var bySlug = {};
      current.forEach(function (p) { bySlug[p.slug] = p; });
      var added = 0;
      imported.forEach(function (p) {
        if (!bySlug[p.slug]) {
          current.push(p);
          bySlug[p.slug] = p;
          added++;
        }
      });
      writeRawPosts(current);
      callback(null, added, current.length);
    });
  }

  // Initialize persisted sort mode on load
  getSortMode();

  window.BlogEngine = {
    parseMarkdown: parseMarkdown,
    getPosts: getPosts,
    getPost: getPost,
    savePost: savePost,
    deletePost: deletePost,
    getBlogMeta: getBlogMeta,
    saveBlogMeta: saveBlogMeta,
    getSortMode: getSortMode,
    setSortMode: setSortMode,
    getTheme: getTheme,
    saveTheme: saveTheme,
    exportJSON: exportJSON,
    importJSON: importJSON,
    appendJSON: appendJSON
  };
})();
