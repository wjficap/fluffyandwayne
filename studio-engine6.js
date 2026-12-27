(function () {
  var STORAGE_KEY = "my_local_blog_posts_v3";
  var THEME_KEY = "my_local_blog_theme_v1";
  var META_KEY = "my_local_blog_meta_v1";

  var VALID_THEMES = [
    "theme-daylight-paper",
    "theme-daylight-contrast",
    "theme-sepia",
    "theme-dark-slate",
    "theme-dark-oled",
    "theme-dark-terminal"
  ];

  var DEFAULT_THEME = "theme-daylight-paper";

  var defaultPosts = [
    {
      slug: "welcome-fast-editor",
      title: "Streamlined Writing Without Extra Clutter",
      date: "Dec 13, 2026",
      tag: "Notes",
      summary: "No cover banners, no extra summary fields—just enter a title, write your post, and press Ctrl + Enter to publish.",
      markdown: "No cover banners, no extra summary fields—just enter a title, write your post, and press **Ctrl + Enter** to publish.\n\n## What Changed\n- Separated UI (`index.html`) from data logic (`studio-engine.js`).\n- Added daytime comfort and dark theme variations.\n- Added edge navigation buttons and Add JSON merging."
    }
  ];

  var postsData = loadInitialPosts();
  sortPostsByTime();

  function loadInitialPosts() {
    var list = defaultPosts.slice();
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) list = parsed;
      }
    } catch (e) {}
    return list;
  }

  function persistPosts() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(postsData));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getTheme() {
    try {
      var savedTheme = window.localStorage.getItem(THEME_KEY);
      if (savedTheme && VALID_THEMES.indexOf(savedTheme) !== -1) {
        return savedTheme;
      }
    } catch (e) {}
    return DEFAULT_THEME;
  }

  function saveTheme(themeClass) {
    var resolved = (themeClass && VALID_THEMES.indexOf(themeClass) !== -1)
      ? themeClass
      : DEFAULT_THEME;
    try {
      window.localStorage.setItem(THEME_KEY, resolved);
    } catch (e) {}
  }

  function getBlogMeta() {
    try {
      var raw = window.localStorage.getItem(META_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.title === "string") {
          return {
            title: parsed.title,
            tagline: typeof parsed.tagline === "string" ? parsed.tagline : ""
          };
        }
      }
    } catch (e) {}
    return {
      title: "Field Notes & Updates",
      tagline: "Clean, distraction-free reading."
    };
  }

  function saveBlogMeta(title, tagline) {
    try {
      window.localStorage.setItem(META_KEY, JSON.stringify({
        title: title,
        tagline: tagline
      }));
    } catch (e) {}
  }

  function parseMarkdown(md) {
    if (!md || !md.trim()) return "";
    var html = md
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    var lines = html.split("\n");
    var out = [];
    var inList = false;

    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].trim();
      if (trimmed.indexOf("## ") === 0) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push("<h2>" + trimmed.slice(3) + "</h2>");
      } else if (trimmed.indexOf("# ") === 0) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push("<h1>" + trimmed.slice(2) + "</h1>");
      } else if (trimmed.indexOf("&gt; ") === 0) {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push("<blockquote>" + trimmed.slice(5) + "</blockquote>");
      } else if (trimmed.indexOf("- ") === 0 || trimmed.indexOf("* ") === 0) {
        if (!inList) { out.push("<ul>"); inList = true; }
        out.push("<li>" + trimmed.slice(2) + "</li>");
      } else if (trimmed === "") {
        if (inList) { out.push("</ul>"); inList = false; }
      } else {
        if (inList) { out.push("</ul>"); inList = false; }
        out.push("<p>" + trimmed + "</p>");
      }
    }
    if (inList) out.push("</ul>");
    return out.join("\n");
  }

  function makeAutoSummary(md) {
    var lines = md.split("\n");
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line && line.indexOf("#") !== 0) {
        var clean = line.replace(/[*`>-]/g, "").trim();
        return clean.length > 140 ? clean.slice(0, 140) + "..." : clean;
      }
    }
    return md.replace(/[#>*`-]/g, "").trim().slice(0, 140);
  }

  function extractPostArray(parsed) {
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.posts)) return parsed.posts;
    if (parsed && typeof parsed.title === "string" && typeof parsed.markdown === "string") {
      return [parsed];
    }
    return null;
  }

  function normalizeKey(str) {
    return (str || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function formatDateDisplay(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) d = new Date();
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric"
    });
  }

  function parseTimestamp(item, fallbackTs) {
    if (item && typeof item.timestamp === "number" && !isNaN(item.timestamp)) {
      return item.timestamp;
    }
    if (item && typeof item.date === "string" && item.date.trim()) {
      var parsed = Date.parse(item.date.trim());
      if (!isNaN(parsed)) return parsed;
    }
    return fallbackTs;
  }

  var SORT_KEY = "my_local_blog_sort_v1";
  var VALID_SORTS = ["newest", "oldest", "random"];
  var displayPosts = [];

  function getSortMode() {
    try {
      var saved = window.localStorage.getItem(SORT_KEY);
      if (saved && VALID_SORTS.indexOf(saved) !== -1) return saved;
    } catch (e) {}
    return "newest";
  }

  function setSortMode(mode) {
    var m = VALID_SORTS.indexOf(mode) !== -1 ? mode : "newest";
    try {
      window.localStorage.setItem(SORT_KEY, m);
    } catch (e) {}
    applySortOrder();
    return m;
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

  function applySortOrder() {
    var mode = getSortMode();
    var base = postsData.slice().sort(function (a, b) {
      var ta = typeof a.timestamp === "number" ? a.timestamp : parseTimestamp(a, 0);
      var tb = typeof b.timestamp === "number" ? b.timestamp : parseTimestamp(b, 0);
      return tb - ta;
    });

    if (mode === "oldest") {
      displayPosts = base.reverse();
    } else if (mode === "random") {
      displayPosts = shuffleArray(base);
    } else {
      displayPosts = base;
    }
    return displayPosts;
  }

  function sortPostsByTime() {
    applySortOrder();
  }

  function normalizeImportedPosts(rawArray, existingPosts) {
    var currentList = existingPosts || [];
    var seenSlugs = {};
    var seenContent = {};

    for (var i = 0; i < currentList.length; i++) {
      var ex = currentList[i];
      if (ex.slug) seenSlugs[ex.slug] = true;
      var sig = normalizeKey(ex.title) + "||" + normalizeKey(ex.markdown);
      seenContent[sig] = true;
    }

    var now = Date.now();
    var out = [];

    for (var idx = 0; idx < rawArray.length; idx++) {
      var item = rawArray[idx];
      if (!item || typeof item.title !== "string" || typeof item.markdown !== "string") {
        continue;
      }

      var sig = normalizeKey(item.title) + "||" + normalizeKey(item.markdown);
      if (seenContent[sig]) {
        continue;
      }
      seenContent[sig] = true;

      var baseSlug = item.slug ||
        item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") ||
        ("imported-" + idx);
      var finalSlug = baseSlug;
      var suffix = 2;
      while (seenSlugs[finalSlug]) {
        finalSlug = baseSlug + "-" + suffix;
        suffix++;
      }
      seenSlugs[finalSlug] = true;

      var ts = parseTimestamp(item, now - idx * 1000);
      out.push({
        slug: finalSlug,
        title: item.title,
        date: item.date || formatDateDisplay(ts),
        timestamp: ts,
        tag: item.tag || "Notes",
        summary: item.summary || makeAutoSummary(item.markdown),
        markdown: item.markdown
      });
    }

    return out;
  }

  function getPosts() {
    if (!displayPosts || displayPosts.length !== postsData.length) {
      applySortOrder();
    }
    return displayPosts;
  }

  function getPost(slug) {
    for (var i = 0; i < postsData.length; i++) {
      if (postsData[i].slug === slug) return postsData[i];
    }
    return null;
  }

  function savePost(entry) {
    var now = Date.now();
    var chosenTs = (typeof entry.timestamp === "number" && !isNaN(entry.timestamp))
      ? entry.timestamp
      : parseTimestamp(entry, now);
    var chosenDate = entry.date || formatDateDisplay(chosenTs);
    var autoSummary = makeAutoSummary(entry.markdown);

    if (entry.slug) {
      for (var i = 0; i < postsData.length; i++) {
        if (postsData[i].slug === entry.slug) {
          postsData[i].title = entry.title;
          postsData[i].tag = entry.tag;
          postsData[i].date = chosenDate;
          postsData[i].timestamp = chosenTs;
          postsData[i].summary = autoSummary;
          postsData[i].markdown = entry.markdown;
          break;
        }
      }
    } else {
      var slug = entry.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || ("post-" + now);
      var exists = postsData.some(function (p) { return p.slug === slug; });
      if (exists) slug += "-" + Math.floor(Math.random() * 1000);
      postsData.unshift({
        slug: slug,
        title: entry.title,
        date: chosenDate,
        timestamp: chosenTs,
        tag: entry.tag,
        summary: autoSummary,
        markdown: entry.markdown
      });
    }

    sortPostsByTime();
    persistPosts();
    return postsData;
  }

  function deletePost(slug) {
    postsData = postsData.filter(function (p) {
      return p.slug !== slug;
    });
    sortPostsByTime();
    persistPosts();
    return postsData;
  }

  function exportJSON() {
    var blob = new Blob([JSON.stringify(postsData, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "posts.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importJSON(file, callback) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var loaded = extractPostArray(JSON.parse(e.target.result));
        if (!loaded) {
          callback("Invalid JSON format (expected an array of posts).");
          return;
        }
        var validPosts = normalizeImportedPosts(loaded, []);
        if (validPosts.length === 0) {
          callback("No valid posts found in file.");
          return;
        }
        postsData = validPosts;
        sortPostsByTime();
        persistPosts();
        callback(null, postsData.length);
      } catch (err) {
        callback("Error reading JSON: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  function appendJSON(file, callback) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var loaded = extractPostArray(JSON.parse(e.target.result));
        if (!loaded) {
          callback("Invalid JSON format (expected an array of posts).");
          return;
        }
        var incoming = normalizeImportedPosts(loaded, postsData);
        if (incoming.length === 0) {
          callback("No new unique posts found in file (duplicates skipped).");
          return;
        }
        postsData = incoming.concat(postsData);
        sortPostsByTime();
        persistPosts();
        callback(null, incoming.length, postsData.length);
      } catch (err) {
        callback("Error reading JSON: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  window.BlogEngine = {
    getPosts: getPosts,
    getPost: getPost,
    savePost: savePost,
    deletePost: deletePost,
    parseMarkdown: parseMarkdown,
    getTheme: getTheme,
    saveTheme: saveTheme,
    getSortMode: getSortMode,
    setSortMode: setSortMode,
    getBlogMeta: getBlogMeta,
    saveBlogMeta: saveBlogMeta,
    exportJSON: exportJSON,
    importJSON: importJSON,
    appendJSON: appendJSON
  };
})();
