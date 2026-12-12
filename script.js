(() => {
  "use strict";

  const content = window.SITE_CONTENT;
  if (!content) {
    throw new Error("SITE_CONTENT is missing. Load content.js before script.js.");
  }

  const byId = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function appendParagraphs(target, paragraphs) {
    target.replaceChildren();
    paragraphs.forEach((text) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      target.append(paragraph);
    });
  }

  function renderLetter() {
    byId("letterClosed").querySelector(".letter-greeting").textContent = content.letter.greeting;
    byId("letterTeaser").textContent = content.letter.teaser;
    appendParagraphs(byId("letterCopy"), content.letter.paragraphs);
    byId("letterSignature").textContent = content.letter.signature;

    const toggle = byId("letterToggle");
    const letterBody = byId("letterBody");
    toggle.addEventListener("click", () => {
      const isOpen = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!isOpen));
      toggle.querySelector("span:first-child").textContent = isOpen ? "Open the letter" : "Fold the letter";
      letterBody.hidden = isOpen;
      letterBody.classList.toggle("is-opening", !isOpen);
    });
  }

  let activePoemIndex = 0;
  let poemOpener = null;
  let favouritePoems = [];

  function poemText(poem) {
    return poem.stanzas.map((stanza) => stanza.join(" ")).join("\n\n");
  }

  function renderPoetry() {
    const collection = byId("poetryCollection");
    const reader = byId("poemReader");
    const signature = document.querySelector(".poetry-signature");

    content.poems.forEach((poem, index) => {
      const card = document.createElement("button");
      card.className = `poem-card reveal${poem.featured ? " is-featured" : ""}`;
      card.type = "button";
      card.setAttribute("aria-label", `Read ${poem.title}${poem.featured ? ", featured poem" : ""}`);

      const marker = document.createElement("span");
      marker.className = "poem-card-marker";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = poem.featured ? "✧ Featured poem" : `A page of poetry · ${String(index + 1).padStart(2, "0")}`;

      const title = document.createElement("span");
      title.className = "poem-card-title";
      title.textContent = poem.title;

      const excerpt = document.createElement("span");
      excerpt.className = "poem-card-excerpt";
      excerpt.textContent = poem.stanzas[0].slice(0, poem.featured ? 4 : 2).join(" ");

      const prompt = document.createElement("span");
      prompt.className = "poem-card-prompt";
      prompt.textContent = "Open this page ↗";

      card.append(marker, title, excerpt, prompt);
      card.addEventListener("click", () => openPoem(index, card));
      collection.append(card);
    });

    const previous = byId("poemPrevious");
    const next = byId("poemNext");
    const back = byId("poemBack");
    const copy = byId("poemCopy");
    const favourite = byId("poemFavourite");
    let favouritesLoaded = false;
    let favouriteSaveQueue = Promise.resolve();

    function renderCurrentPoem() {
      const poem = content.poems[activePoemIndex];
      const page = byId("poemPage");
      page.classList.remove("is-changing");
      void page.offsetWidth;
      page.classList.add("is-changing");
      byId("poemSubtitle").textContent = poem.subtitle;
      byId("poemReaderTitle").textContent = poem.title;
      byId("poemCount").textContent = `${String(activePoemIndex + 1).padStart(2, "0")} / ${String(content.poems.length).padStart(2, "0")}`;

      const copyTarget = byId("poemReaderCopy");
      copyTarget.replaceChildren();
      let lineIndex = 0;
      poem.stanzas.forEach((stanza) => {
        const group = document.createElement("div");
        group.className = "poem-stanza";
        stanza.forEach((line) => {
          const paragraph = document.createElement("p");
          paragraph.style.animationDelay = `${Math.min(lineIndex * 90, 900)}ms`;
          lineIndex += 1;
          paragraph.textContent = line;
          group.append(paragraph);
        });
        copyTarget.append(group);
      });

      const isFavourite = favouritePoems.includes(poem.id);
      favourite.setAttribute("aria-pressed", String(isFavourite));
      favourite.querySelector("span").textContent = isFavourite ? "Saved" : "Save";
      favourite.firstChild.textContent = isFavourite ? "♥ " : "♡ ";
      byId("poemStatus").textContent = "";
      window.setTimeout(() => page.classList.remove("is-changing"), reduceMotion ? 0 : 240);
    }

    function openPoem(index, opener) {
      activePoemIndex = index;
      poemOpener = opener;
      collection.hidden = true;
      signature.hidden = true;
      reader.hidden = false;
      renderCurrentPoem();
      byId("poemReaderTitle").focus({ preventScroll: true });
      reader.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }

    function stepPoem(step) {
      activePoemIndex = (activePoemIndex + step + content.poems.length) % content.poems.length;
      renderCurrentPoem();
      byId("poemReaderTitle").focus({ preventScroll: true });
    }

    function closePoem() {
      reader.hidden = true;
      collection.hidden = false;
      signature.hidden = false;
      poemOpener?.focus();
      poemOpener = null;
    }

    previous.addEventListener("click", () => stepPoem(-1));
    next.addEventListener("click", () => stepPoem(1));
    back.addEventListener("click", closePoem);
    copy.addEventListener("click", async () => {
      const poem = content.poems[activePoemIndex];
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
        await navigator.clipboard.writeText(poemText(poem));
        byId("poemStatus").textContent = "Poem copied to your clipboard.";
      } catch {
        byId("poemStatus").textContent = "Copying isn't available here. You can select the poem text and copy it.";
      }
    });
    favourite.addEventListener("click", () => {
      const poemId = content.poems[activePoemIndex].id;
      favouritePoems = favouritePoems.includes(poemId)
        ? favouritePoems.filter((id) => id !== poemId)
        : [...favouritePoems, poemId];

      let savedLocally = true;
      try {
        window.localStorage.setItem("rizul-world-favourite-poems", JSON.stringify(favouritePoems));
      } catch {
        savedLocally = false;
      }
      renderCurrentPoem();
      if (favouritesLoaded) {
        saveFavouritesToNeon();
      } else {
        byId("poemStatus").textContent = savedLocally
          ? "Saved on this device. Neon sync isn't available yet."
          : "This browser couldn't save favourites. Your change will last until you leave the page.";
      }
    });

    try {
      const saved = JSON.parse(window.localStorage.getItem("rizul-world-favourite-poems") || "[]");
      if (Array.isArray(saved)) favouritePoems = saved.filter((id) => content.poems.some((poem) => poem.id === id));
    } catch {
      byId("poemStatus").textContent = "Saved favourites aren't available in this browser.";
    }

    function saveFavouritesToNeon() {
      favouriteSaveQueue = favouriteSaveQueue
        .then(async () => {
          const response = await fetch("/api/favourites", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ poemIds: favouritePoems })
          });
          if (!response.ok) throw new Error(`Neon returned ${response.status}.`);
        })
        .then(() => {
          byId("poemStatus").textContent = "Your favourites are saved on this browser.";
        })
        .catch(() => {
          byId("poemStatus").textContent = "Neon couldn't save your favourites. They remain on this device.";
        });
      return favouriteSaveQueue;
    }

    async function loadFavouritesFromNeon() {
      try {
        const response = await fetch("/api/favourites");
        if (!response.ok) throw new Error(`Neon returned ${response.status}.`);
        const result = await response.json();
        if (!result || !Array.isArray(result.poemIds)) throw new Error("Neon returned invalid favourites.");
        const savedIds = result.poemIds.filter((id) => content.poems.some((poem) => poem.id === id));
        favouritePoems = [...new Set([...savedIds, ...favouritePoems])];
        favouritesLoaded = true;
        try {
          window.localStorage.setItem("rizul-world-favourite-poems", JSON.stringify(favouritePoems));
        } catch {
          // Neon remains the source of persistence when browser storage is unavailable.
        }
        renderCurrentPoem();
        await saveFavouritesToNeon();
      } catch {
        favouritesLoaded = false;
        byId("poemStatus").textContent = "Neon couldn't load favourites. Any changes are saved on this device.";
      }
    }

    loadFavouritesFromNeon();
  }

  function renderAdoreLetter() {
    byId("adoreGreeting").textContent = content.adoreLetter.greeting;
    appendParagraphs(byId("adoreCopy"), content.adoreLetter.paragraphs);
    byId("adoreSignature").textContent = content.adoreLetter.signature;
  }

  function renderMusicRoom() {
    const container = byId("musicCollections");
    content.musicRooms.forEach((collection, index) => {
      const section = document.createElement("article");
      section.className = `music-collection reveal${index === 0 ? " is-dreamy" : " is-love"}`;
      section.setAttribute("aria-labelledby", `${collection.id}-title`);

      const vinyl = document.createElement("div");
      vinyl.className = "music-vinyl";
      vinyl.setAttribute("aria-hidden", "true");
      const vinylLabel = document.createElement("span");
      vinylLabel.textContent = collection.artist.split(" ").map((word) => word[0]).join("").slice(0, 3);
      vinyl.append(vinylLabel);

      const copy = document.createElement("div");
      copy.className = "music-collection-copy";
      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = collection.artist;
      const title = document.createElement("h3");
      title.id = `${collection.id}-title`;
      title.textContent = collection.title;
      const description = document.createElement("p");
      description.className = "music-description";
      description.textContent = collection.description;
      copy.append(eyebrow, title, description);

      const tracks = document.createElement("ol");
      tracks.className = "music-track-list";
      collection.tracks.forEach((track, trackIndex) => {
        const item = document.createElement("li");
        const number = document.createElement("span");
        number.className = "music-track-number";
        number.setAttribute("aria-hidden", "true");
        number.textContent = String(trackIndex + 1).padStart(2, "0");

        const link = document.createElement("a");
        link.href = `https://open.spotify.com/search/${encodeURIComponent(`${track} ${collection.artist}`)}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", `Listen to ${track} by ${collection.artist} on Spotify (opens in a new tab)`);
        link.textContent = track;

        const action = document.createElement("span");
        action.className = "music-track-action";
        action.setAttribute("aria-hidden", "true");
        action.textContent = "Full track on Spotify ↗";
        item.append(number, link, action);
        tracks.append(item);
      });

      const player = document.createElement("iframe");
      player.className = "music-player";
      player.title = `Spotify player for ${collection.artist}`;
      player.src = `https://open.spotify.com/embed/artist/${encodeURIComponent(collection.spotifyArtistId)}?utm_source=generator&theme=0`;
      player.width = "100%";
      player.height = "352";
      player.loading = "lazy";
      player.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      player.allowFullscreen = true;
      player.referrerPolicy = "strict-origin-when-cross-origin";

      section.append(vinyl, copy, tracks, player);
      container.append(section);
    });
  }

  function renderFinalExperience() {
    const final = content.finalExperience;
    byId("finalExperienceTitle").textContent = final.heading;
    const copy = byId("finalExperienceCopy");
    final.paragraphs.forEach((text, index) => {
      const paragraph = document.createElement("p");
      paragraph.className = "reveal";
      paragraph.style.transitionDelay = `${index * 180}ms`;
      paragraph.textContent = text;
      copy.append(paragraph);
    });
    byId("finalExperienceSignature").textContent = final.signature;
    byId("footerSignature").textContent = final.signature;
  }

  function renderOpenWhenCards() {
    const grid = byId("openWhenGrid");
    content.openWhen.forEach((note, index) => {
      const card = document.createElement("button");
      card.className = "when-card reveal";
      card.type = "button";
      card.setAttribute("aria-label", `Open note: ${note.title}`);

      const symbol = document.createElement("span");
      symbol.className = "when-mark";
      symbol.setAttribute("aria-hidden", "true");
      symbol.textContent = note.symbol;

      const title = document.createElement("h3");
      title.textContent = note.shortTitle;
      const description = document.createElement("p");
      description.textContent = note.description;
      const arrow = document.createElement("span");
      arrow.className = "when-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↗";

      card.append(symbol, title, description, arrow);
      card.addEventListener("click", () => openNote(note));
      grid.append(card);
      observeReveal(card);
    });
  }

  const noteDialog = byId("noteDialog");
  let noteOpener = null;

  function openNote(note, opener = document.activeElement) {
    noteOpener = opener;
    byId("noteTitle").textContent = note.title;
    appendParagraphs(byId("noteCopy"), note.paragraphs);
    byId("noteSignature").textContent = content.letter.signature;
    noteDialog.showModal();
  }

  function closeNote() {
    if (noteDialog.open) noteDialog.close();
  }

  noteDialog.querySelector("[data-close-dialog]").addEventListener("click", closeNote);
  noteDialog.addEventListener("click", (event) => {
    if (event.target === noteDialog) closeNote();
  });
  noteDialog.addEventListener("close", () => {
    noteOpener?.focus();
    noteOpener = null;
  });

  function renderGallery() {
    const grid = byId("photoGrid");
    content.gallery.forEach((photo, index) => {
      const button = document.createElement("button");
      button.className = "photo-card reveal";
      button.type = "button";
      button.setAttribute("aria-label", `View photograph ${index + 1}: ${photo.caption}`);

      const image = document.createElement("img");
      image.src = photo.src;
      image.alt = photo.alt;
      image.loading = index < 3 ? "eager" : "lazy";
      image.decoding = "async";
      if (index === 0) image.fetchPriority = "high";

      const caption = document.createElement("span");
      caption.className = "photo-caption";
      caption.textContent = photo.caption;
      const number = document.createElement("span");
      number.className = "photo-number";
      number.setAttribute("aria-hidden", "true");
      number.textContent = String(index + 1).padStart(2, "0");

      const figcaption = document.createElement("span");
      figcaption.className = "photo-figcaption";
      figcaption.append(caption, number);
      button.append(image, figcaption);
      button.addEventListener("click", () => openLightbox(index, button));
      grid.append(button);
      observeReveal(button);
    });
  }

  function setupPhotoAgent() {
    const form = byId("photoAgentForm");
    const input = byId("photoUpload");
    const submit = byId("photoAgentSubmit");
    const status = byId("photoAgentStatus");
    const previewGrid = byId("photoPreviewGrid");
    const originalPreview = byId("photoOriginalPreview");
    const resultCard = byId("photoResultCard");
    const resultPreview = byId("photoResultPreview");
    const resultCaption = byId("photoGeneratedCaption");
    const maxFileSize = 10 * 1024 * 1024;
    const maxCompressedSize = 2_900_000;
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
    let selectedPhoto = null;
    let localPreviewUrl = "";
    status.textContent = "Choose a photo to preview it privately.";

    function clearResult() {
      resultCard.hidden = true;
      resultPreview.removeAttribute("src");
      resultPreview.alt = "";
      resultCaption.textContent = "";
    }

    function releaseLocalPreview() {
      if (!localPreviewUrl) return;
      URL.revokeObjectURL(localPreviewUrl);
      localPreviewUrl = "";
    }

    async function preparePhotoForCaption(photo) {
      const sourceUrl = URL.createObjectURL(photo);
      try {
        const image = new Image();
        await new Promise((resolve, reject) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", () => reject(new Error("This browser couldn't read that photo. Try a JPG or PNG.")), { once: true });
          image.src = sourceUrl;
        });

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser can't prepare the photo for captioning.");

        const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
        let compressedPhoto = null;
        for (const maxDimension of [1600, 1280, 1024]) {
          const scale = Math.min(1, maxDimension / longestSide);
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          context.drawImage(image, 0, 0, canvas.width, canvas.height);

          for (const quality of [.82, .68, .55]) {
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
            if (!blob) throw new Error("This browser couldn't compress the photo.");
            if (blob.size <= maxCompressedSize) {
              compressedPhoto = blob;
              break;
            }
          }
          if (compressedPhoto) break;
        }
        if (!compressedPhoto) throw new Error("This photo couldn't be compressed small enough. Try a smaller image.");

        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.addEventListener("load", () => resolve(reader.result), { once: true });
          reader.addEventListener("error", () => reject(new Error("This browser couldn't prepare the photo.")), { once: true });
          reader.readAsDataURL(compressedPhoto);
        });
        return { mimeType: "image/jpeg", imageData: String(dataUrl).split(",")[1] };
      } finally {
        URL.revokeObjectURL(sourceUrl);
      }
    }

    input.addEventListener("change", () => {
      selectedPhoto = input.files?.[0] || null;
      clearResult();

      if (!selectedPhoto) {
        releaseLocalPreview();
        previewGrid.hidden = true;
        status.textContent = "Choose a photo to see a private preview.";
        return;
      }

      if (!allowedTypes.has(selectedPhoto.type)) {
        input.value = "";
        selectedPhoto = null;
        releaseLocalPreview();
        previewGrid.hidden = true;
        status.textContent = "Please choose a JPG, PNG, WebP, or HEIC image.";
        return;
      }

      if (selectedPhoto.size > maxFileSize) {
        input.value = "";
        selectedPhoto = null;
        releaseLocalPreview();
        previewGrid.hidden = true;
        status.textContent = "That photo is over 10 MB. Choose a smaller image.";
        return;
      }

      releaseLocalPreview();
      localPreviewUrl = URL.createObjectURL(selectedPhoto);
      originalPreview.src = localPreviewUrl;
      previewGrid.hidden = false;
      status.textContent = "Private preview ready. Generate a caption whenever you're ready.";
    });

    resultPreview.addEventListener("error", () => {
      resultCard.hidden = true;
      status.textContent = "The selected photo preview couldn't be displayed.";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!selectedPhoto) {
        status.textContent = "Choose a photo before generating a caption.";
        input.focus();
        return;
      }

      const photoBeingSent = selectedPhoto;
      input.disabled = true;
      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");
      status.textContent = "Writing a little caption. This can take a moment…";

      try {
        let response;
        try {
          const preparedPhoto = await preparePhotoForCaption(photoBeingSent);
          response = await fetch("/api/photo-caption", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...preparedPhoto, prompt: content.photoAgentPrompt })
          });
        } catch (error) {
          status.textContent = error instanceof Error ? error.message : "Couldn't reach the photo caption service.";
          return;
        }

        if (!response.ok) {
          const failure = await response.json().catch(() => null);
          status.textContent = failure?.error || `The photo caption service returned an error (${response.status}).`;
          return;
        }

        let result;
        try {
          result = await response.json();
        } catch {
          status.textContent = "The photo AI service returned an unreadable response.";
          return;
        }

        if (!result || typeof result.caption !== "string" || !result.caption.trim()) {
          status.textContent = "The AI caption service returned no caption.";
          return;
        }

        const caption = result.caption.trim().slice(0, 500);
        resultPreview.alt = caption;
        resultPreview.src = localPreviewUrl;
        resultCaption.textContent = caption;
        resultCard.hidden = false;
        try {
          const saveResponse = await fetch("/api/photos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ caption, imageUrl: null })
          });
          if (!saveResponse.ok) throw new Error(`Neon returned ${saveResponse.status}.`);
          status.textContent = "Your caption is ready and saved to Neon.";
        } catch {
          status.textContent = "Your caption is ready, but Neon couldn't save it.";
        }
      } finally {
        input.disabled = false;
        submit.disabled = false;
        submit.removeAttribute("aria-busy");
      }
    });

    window.addEventListener("pagehide", releaseLocalPreview);
  }

  const lightbox = byId("lightboxDialog");
  let activePhotoIndex = 0;
  let photoOpener = null;

  function updateLightbox(animate = false) {
    const photo = content.gallery[activePhotoIndex];
    const image = byId("lightboxImage");
    if (animate) image.classList.add("is-changing");
    image.src = photo.src;
    image.alt = photo.alt;
    byId("lightboxCaption").textContent = photo.caption;
    byId("lightboxCount").textContent = `${String(activePhotoIndex + 1).padStart(2, "0")} / ${String(content.gallery.length).padStart(2, "0")}`;
    if (animate) window.requestAnimationFrame(() => image.classList.remove("is-changing"));
  }

  function openLightbox(index, opener) {
    if (!content.gallery.length) return;
    activePhotoIndex = index;
    photoOpener = opener;
    updateLightbox();
    lightbox.showModal();
    lightbox.querySelector("[data-close-lightbox]").focus();
  }

  function stepLightbox(step) {
    activePhotoIndex = (activePhotoIndex + step + content.gallery.length) % content.gallery.length;
    updateLightbox(true);
  }

  function closeLightbox() {
    if (lightbox.open) lightbox.close();
  }

  lightbox.querySelector("[data-close-lightbox]").addEventListener("click", closeLightbox);
  lightbox.querySelectorAll("[data-lightbox-step]").forEach((button) => {
    button.addEventListener("click", () => stepLightbox(Number(button.dataset.lightboxStep)));
  });
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  lightbox.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    }
  });
  lightbox.addEventListener("close", () => {
    photoOpener?.focus();
    photoOpener = null;
  });

  function setupInvitation() {
    const welcome = byId("welcome");
    const invitation = byId("openInvitation");
    const enter = byId("enterSite");
    let invitationOpened = false;

    invitation.addEventListener("click", () => {
      if (invitationOpened) return;
      invitationOpened = true;
      invitation.classList.add("is-open");
      invitation.setAttribute("aria-expanded", "true");
      invitation.setAttribute("aria-label", "Invitation opened");
      byId("invitationPrompt").textContent = "A little note, opened just for you";
      welcome.classList.add("is-open");
      window.setTimeout(() => {
        enter.hidden = false;
        enter.focus();
      }, reduceMotion ? 0 : 500);
    });

    enter.addEventListener("click", () => {
      document.body.classList.remove("is-gated");
      document.body.classList.add("is-entered");
      byId("siteHeader").inert = false;
      byId("siteContent").inert = false;
      byId("siteFooter").inert = false;
      welcome.classList.add("is-dismissed");
      window.setTimeout(() => {
        welcome.hidden = true;
        byId("home").setAttribute("tabindex", "-1");
        byId("home").focus({ preventScroll: true });
        byId("home").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      }, reduceMotion ? 0 : 760);
    });
  }

  function setupSecret() {
    const form = byId("secretForm");
    const input = byId("secretWord");
    byId("secretHint").textContent = content.secretHint;
    appendParagraphs(byId("finalCopy"), content.finalLetter.paragraphs);
    byId("finalSignature").textContent = content.finalLetter.signature;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const expected = String(content.secretPassphrase || "").trim();
      const received = input.value.trim();
      const status = byId("secretStatus");

      if (!expected) {
        status.textContent = "The secret word has not been set in content.js yet.";
        return;
      }

      if (received.toLocaleLowerCase() !== expected.toLocaleLowerCase()) {
        status.textContent = "Not quite. Take your time with the little clue.";
        input.select();
        return;
      }

      status.textContent = "There you are.";
      form.hidden = true;
      byId("secretHint").hidden = true;
      byId("finalLetter").hidden = false;
      byId("finalLetter").focus({ preventScroll: true });
    });
  }

  function setupMobileNavigation() {
    const toggle = byId("menuToggle");
    const nav = byId("primaryNav");
    const mobileQuery = window.matchMedia("(max-width: 620px)");
    nav.inert = mobileQuery.matches;

    function setMenuOpen(isOpen) {
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
      nav.classList.toggle("is-open", isOpen);
      nav.inert = mobileQuery.matches && !isOpen;
    }

    toggle.addEventListener("click", () => {
      setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });
    document.addEventListener("click", (event) => {
      if (!nav.contains(event.target) && !toggle.contains(event.target)) setMenuOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        toggle.focus();
      }
    });
    const closeOnResize = () => setMenuOpen(false);
    if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", closeOnResize);
    else mobileQuery.addListener(closeOnResize);
  }

  function setupMusicToggle() {
    const button = byId("soundToggle");
    const audio = byId("ambientMusic");
    const label = byId("soundLabel");
    const status = byId("soundStatus");
    const source = String(content.musicSource || "").trim();
    let statusTimer;

    function announce(message) {
      status.textContent = message;
      status.classList.add("is-visible");
      window.clearTimeout(statusTimer);
      statusTimer = window.setTimeout(() => status.classList.remove("is-visible"), 4200);
    }

    if (source) {
      audio.src = source;
      audio.volume = 0.35;
    }

    button.addEventListener("click", async () => {
      if (!source) {
        announce("No music file is included. Add a local audio file path in content.js to enable playback.");
        return;
      }

      if (audio.paused) {
        try {
          await audio.play();
          button.setAttribute("aria-pressed", "true");
          label.textContent = "Sound on";
          announce("Music is playing.");
        } catch {
          announce("The selected audio could not be played. Check the music path in content.js.");
        }
      } else {
        audio.pause();
        button.setAttribute("aria-pressed", "false");
        label.textContent = "Sound off";
        announce("Music is paused.");
      }
    });
  }

  function setupBackToTop() {
    const button = byId("backToTop");
    const update = () => {
      const isVisible = window.scrollY > 560;
      button.classList.toggle("is-visible", isVisible);
      button.tabIndex = isVisible ? 0 : -1;
    };
    window.addEventListener("scroll", update, { passive: true });
    button.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
    update();
  }

  function setupCustomCursor() {
    const cursor = byId("customCursor");
    if (!window.matchMedia("(pointer: fine) and (min-width: 900px)").matches) return;

    document.body.classList.add("has-custom-cursor");
    document.addEventListener("pointermove", (event) => {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
    });
    document.querySelectorAll("a, button").forEach((element) => {
      element.addEventListener("pointerenter", () => cursor.classList.add("is-hovering"));
      element.addEventListener("pointerleave", () => cursor.classList.remove("is-hovering"));
    });
  }

  let revealObserver;

  function observeReveal(element) {
    if (revealObserver) revealObserver.observe(element);
    else element.classList.add("is-visible");
  }

  function setupScrollReveal() {
    const elements = document.querySelectorAll(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => revealObserver.observe(element));
  }

  function setupStarField() {
    const canvas = byId("starCanvas");
    const sky = canvas.parentElement;
    const context = canvas.getContext("2d");
    const message = byId("skyMessage");
    const messages = content.skyMessages;

    if (!context) {
      throw new Error("This browser does not support the canvas needed for the interactive sky.");
    }

    const baseStarCount = 72;
    const maxStarCount = 122;
    let stars = [];
    let wishes = [];
    let wishesLoaded = false;
    let wishSaveTimeout = 0;
    let wishSaveQueue = Promise.resolve();
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frame = 0;
    let skyIsVisible = false;
    let previousMessage = -1;

    function resize() {
      const bounds = sky.getBoundingClientRect();
      const oldWidth = width;
      const oldHeight = height;
      width = bounds.width;
      height = bounds.height;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      if (!stars.length) {
        stars = Array.from({ length: baseStarCount }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 1.25 + .35,
          alpha: Math.random() * .5 + .35,
          phase: Math.random() * Math.PI * 2,
          wishedAt: 0
        }));
      } else if (oldWidth && oldHeight) {
        stars.forEach((star) => {
          star.x = star.x / oldWidth * width;
          star.y = star.y / oldHeight * height;
        });
      }
      draw();
    }

    function draw(time = 0) {
      context.clearRect(0, 0, width, height);
      stars.forEach((star) => {
        const twinkle = reduceMotion ? .82 : .64 + .36 * Math.sin(time / 1150 + star.phase);
        const age = star.wishedAt ? Math.min((time - star.wishedAt) / 650, 1) : 1;
        const radius = star.radius + (star.wishedAt ? Math.sin(age * Math.PI) * 2.2 : 0);
        context.beginPath();
        context.arc(star.x, star.y, radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(255, 238, 224, ${star.alpha * twinkle})`;
        if (star.wishedAt && age < 1) {
          context.shadowColor = "rgba(241, 196, 173, .9)";
          context.shadowBlur = 17 * (1 - age);
        } else {
          context.shadowBlur = 0;
        }
        context.fill();
        context.shadowBlur = 0;
      });

    }

    function startAnimation() {
      if (reduceMotion || !skyIsVisible || frame) return;
      const animate = (time) => {
        if (!skyIsVisible) {
          frame = 0;
          return;
        }
        draw(time);
        frame = window.requestAnimationFrame(animate);
      };
      frame = window.requestAnimationFrame(animate);
    }

    function showSkyMessage() {
      if (!messages.length) return;
      let next = Math.floor(Math.random() * messages.length);
      if (messages.length > 1 && next === previousMessage) next = (next + 1) % messages.length;
      previousMessage = next;
      message.classList.add("is-changing");
      window.setTimeout(() => {
        message.textContent = messages[next];
        message.classList.remove("is-changing");
      }, reduceMotion ? 0 : 180);
    }

    function normalizeWishes(value) {
      if (!Array.isArray(value)) return [];
      return value
        .filter((wish) => wish && Number.isFinite(wish.x) && Number.isFinite(wish.y) &&
          wish.x >= 0 && wish.x <= 1 && wish.y >= 0 && wish.y <= 1)
        .map(({ x, y }) => ({
          x: Math.round(x * 10000) / 10000,
          y: Math.round(y * 10000) / 10000
        }))
        .slice(-maxStarCount + baseStarCount);
    }

    function mergeWishes(first, second) {
      const unique = new Map();
      [...first, ...second].forEach((wish) => unique.set(`${wish.x}:${wish.y}`, wish));
      return [...unique.values()].slice(-maxStarCount + baseStarCount);
    }

    function renderWishes() {
      stars.splice(baseStarCount);
      wishes.forEach((wish) => {
        stars.push({
          x: wish.x * width,
          y: wish.y * height,
          radius: 2,
          alpha: 1,
          phase: 0,
          wishedAt: 0
        });
      });
      draw(performance.now());
    }

    function saveLocalWishes() {
      try {
        window.localStorage.setItem("rizul-world-sky-wishes", JSON.stringify(wishes));
      } catch {
        message.textContent = "This browser couldn't save your stars locally.";
      }
    }

    function saveWishesToNeon() {
      window.clearTimeout(wishSaveTimeout);
      wishSaveTimeout = window.setTimeout(() => {
        wishSaveQueue = wishSaveQueue
          .then(async () => {
            const response = await fetch("/api/wishes", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ wishes })
            });
            if (!response.ok) throw new Error(`Neon returned ${response.status}.`);
          })
          .catch(() => {
            message.textContent = "Your star appeared, but Neon couldn't save it. It remains saved on this device.";
          });
      }, 250);
    }

    async function loadWishesFromNeon() {
      try {
        const local = JSON.parse(window.localStorage.getItem("rizul-world-sky-wishes") || "[]");
        wishes = normalizeWishes(local);
      } catch {
        wishes = [];
      }
      renderWishes();

      try {
        const response = await fetch("/api/wishes");
        if (!response.ok) throw new Error(`Neon returned ${response.status}.`);
        const result = await response.json();
        if (!result || !Array.isArray(result.wishes)) throw new Error("Neon returned invalid stars.");
        const remote = normalizeWishes(result.wishes);
        wishes = mergeWishes(remote, wishes);
        wishesLoaded = true;
        renderWishes();
        saveLocalWishes();
        if (JSON.stringify(wishes) !== JSON.stringify(remote)) saveWishesToNeon();
      } catch {
        message.textContent = "Neon couldn't load saved stars. New stars remain on this device.";
      }
    }

    canvas.addEventListener("click", (event) => {
      const bounds = canvas.getBoundingClientRect();
      if (stars.length >= maxStarCount) stars.splice(baseStarCount, 1);
      if (wishes.length >= maxStarCount - baseStarCount) wishes.shift();
      const wish = {
        x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
        y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
      };
      wishes.push(wish);
      stars.push({
        x: wish.x * width,
        y: wish.y * height,
        radius: 2,
        alpha: 1,
        phase: 0,
        wishedAt: performance.now()
      });
      saveLocalWishes();
      if (wishesLoaded) saveWishesToNeon();
      showSkyMessage();
      draw(performance.now());
      startAnimation();
    });

    if ("ResizeObserver" in window) {
      new ResizeObserver(resize).observe(sky);
    } else {
      window.addEventListener("resize", resize);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        skyIsVisible = entry.isIntersecting;
        if (skyIsVisible) {
          draw(performance.now());
          startAnimation();
        } else if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
      }).observe(sky);
    } else {
      skyIsVisible = true;
    }

    resize();
    loadWishesFromNeon();
    startAnimation();
  }

  renderLetter();
  renderPoetry();
  renderAdoreLetter();
  renderMusicRoom();
  renderFinalExperience();
  renderOpenWhenCards();
  renderGallery();
  setupPhotoAgent();
  setupInvitation();
  setupSecret();
  setupMobileNavigation();
  setupMusicToggle();
  setupBackToTop();
  setupCustomCursor();
  setupScrollReveal();
  setupStarField();
})();
