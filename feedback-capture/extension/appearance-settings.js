(async () => {
  const container = document.querySelector("[data-appearance-settings]");
  if (!container) return;
  try {
    const library = await designReady;
    replaceMarkup(container, `<fieldset class="appearance-setting"><legend>Design studio</legend>
      <label for="design-choice">Interface</label><select id="design-choice"><optgroup label="The two main themes">${library.mainWorlds.map(world => `<option value="${world.id}">${world.name} · ${world.id === "vector" ? "Pink" : "Green"}</option>`).join("")}</optgroup><optgroup label="Earlier studies · archive">${library.designWorlds.filter(world => !library.mainWorlds.includes(world)).map(world => `<option value="${world.id}">${world.name}</option>`).join("")}</optgroup></select>
      <label for="layout-choice">Layout</label><select id="layout-choice"></select>
      <fieldset class="palette-setting"><legend>Color theme</legend><div id="design-palettes"></div></fieldset>
      <p id="design-description"></p><p class="setting-status" data-appearance-status role="status" aria-live="polite"></p>
    </fieldset>`);
    const design = container.querySelector("#design-choice");
    const layout = container.querySelector("#layout-choice");
    const palettes = container.querySelector("#design-palettes");
    const description = container.querySelector("#design-description");
    function show() {
      const restorePaletteFocus = palettes.contains(document.activeElement);
      const world = library.getWorld(currentAppearance);
      design.value = currentAppearance.design;
      replaceMarkup(layout, world ? world.layouts.map((item,index) => `<option value="${index}">${String.fromCharCode(65+index)} · ${item.name}</option>`).join("") : '<option value="0">Original compact popup</option>');
      layout.value = String(currentAppearance.layout);
      layout.disabled = !world || world.layouts.length === 1;
      replaceMarkup(palettes, world ? world.themes.map((theme,index) => `<label class="palette-option"><input name="design-palette" type="radio" value="${index}"${index === currentAppearance.palette ? " checked" : ""}><span><i aria-hidden="true" style="--swatch-bg:${theme.bg};--swatch-accent:${theme.accent}"></i>${theme.scheme === "light" ? "Light" : "Dark"} · ${theme.name}</span></label>`).join("") : '<p class="setting-status">Use the Classic theme controls below.</p>');
      description.textContent = world ? `${world.position} ${world.layouts[currentAppearance.layout].description}` : "The existing Pinpoint interface, unchanged.";
      const legacy = document.querySelector(".theme-setting");
      if (legacy) legacy.hidden = Boolean(world);
      if (restorePaletteFocus) palettes.querySelector("input:checked")?.focus({ preventScroll:true });
    }
    async function save(next) {
      try {
        await saveAppearance(next);
      } catch (error) {
        console.error("Pinpoint could not save the design.", error);
        container.querySelector("[data-appearance-status]").textContent = error.message || "Could not save your design. Try again.";
        show();
      }
    }
    design.addEventListener("change", () => save(library.mainAppearances.find(appearance => appearance.design === design.value) || {design:design.value,layout:0,palette:0}));
    layout.addEventListener("change", () => save({...currentAppearance,layout:Number(layout.value)}));
    palettes.addEventListener("change", event => {
      if (event.target instanceof HTMLInputElement && event.target.checked) {
        save({...currentAppearance,palette:Number(event.target.value)});
      }
    });
    document.addEventListener("appearancechange", show);
    await loadAppearance();
    show();
  } catch (error) {
    console.error("Pinpoint could not load the design studio.", error);
    container.textContent = "The design studio could not load. Reopen Settings to retry.";
  }
})();
