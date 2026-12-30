// list.js calls this for each visible place.
window.addPlaceActions = function (card, place, index) {
  function save(change) {
    const places = JSON.parse(localStorage.getItem("places") || "[]");
    // Another tab may have deleted or changed this post while a dialog was open.
    if (JSON.stringify(places[index]) !== JSON.stringify(place)) {
      window.renderPlaces();
      alert("The list has changed. Please try again.");
      return;
    }
    change(places);
    localStorage.setItem("places", JSON.stringify(places));
    window.renderPlaces();
  }

  function button(label, onClick) {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = label;
    control.addEventListener("click", onClick);
    card.append(control);
    return control;
  }

  button("Edit rent", () => {
    const input = prompt("New rent per seat (৳)", place.rent);
    if (input === null) return;
    const rent = Number(input);
    if (!Number.isFinite(rent) || rent <= 0) {
      alert("Rent must be greater than 0.");
      return;
    }
    save(places => {
      places[index].rent = rent;
    });
  });

  button("Delete", () => {
    if (confirm("Delete the post for " + place.area + "?")) {
      save(places => places.splice(index, 1));
    }
  });

  const takeSeat = button("Take a seat", () => {
    if (place.seats > 0) {
      save(places => {
        places[index].seats -= 1;
      });
    }
  });
  takeSeat.disabled = !(place.seats > 0);
};

if (document.readyState !== "loading") window.renderPlaces?.();
