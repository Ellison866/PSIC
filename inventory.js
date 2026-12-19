export function createInventory({ state, onEatMeat, onDropMeat, onSelectWeapon, onClearWeapon }) {
  const panel = document.createElement("aside");
  panel.id = "inventory-panel";
  panel.hidden = true;
  panel.style.cssText = "position:fixed;right:1rem;top:1rem;z-index:10;width:min(320px,calc(100vw - 2rem));padding:1rem;border:3px solid #25323b;border-radius:12px;background:rgba(255,248,232,.97);color:#25323b;box-shadow:0 8px 0 rgba(37,50,59,.35);font-family:Trebuchet MS,system-ui,sans-serif";
  document.body.appendChild(panel);

  function button(label, action, active = false) {
    const item = document.createElement("button");
    item.type = "button";
    item.textContent = label;
    item.style.cssText = `border:2px solid #78928a;border-radius:7px;padding:.55rem;background:${active ? "#ffe06a" : "#eaf6e8"};color:#25323b;font:inherit;font-weight:800;cursor:pointer`;
    item.addEventListener("click", action);
    return item;
  }

  function render() {
    panel.replaceChildren();
    const title = document.createElement("h2");
    title.textContent = "Inventory";
    title.style.cssText = "margin:0 0 .7rem;font-size:1.5rem";
    panel.appendChild(title);
    const meat = document.createElement("p");
    meat.textContent = `Cooked meat: ${state.inventory.meat}`;
    meat.style.margin = "0 0 .5rem";
    panel.appendChild(meat);
    const meatActions = document.createElement("div");
    meatActions.style.cssText = "display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.8rem";
    meatActions.appendChild(button("Eat meat", onEatMeat, false));
    meatActions.appendChild(button("Drop meat", onDropMeat, false));
    panel.appendChild(meatActions);
    const label = document.createElement("p");
    label.textContent = `Weapons · held: ${state.heldWeapon?.name || "empty hand"}`;
    label.style.cssText = "margin:.4rem 0;font-weight:900";
    panel.appendChild(label);
    panel.appendChild(button("Empty hand", onClearWeapon, !state.heldWeapon));
    state.inventory.weapons.forEach((weapon, index) => panel.appendChild(button(`${weapon.name} · damage ${weapon.damage}`, () => onSelectWeapon(index), state.heldWeapon?.id === weapon.id)));
    const hint = document.createElement("p");
    hint.textContent = "Press I to close.";
    hint.style.cssText = "margin:.8rem 0 0;color:#536c5a;font-size:.8rem";
    panel.appendChild(hint);
  }

  function toggle() { panel.hidden = !panel.hidden; render(); }
  document.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "i" && !["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) { event.preventDefault(); toggle(); }
    if (event.key === "Escape") panel.hidden = true;
  });
  render();
  return { render, toggle };
}
