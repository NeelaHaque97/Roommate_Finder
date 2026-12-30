// add.js saves [{ area, rent, seats }, ...] under "places", then calls renderPlaces().
(() => {
  let search;
  let list;

  function renderPlaces() {
    if (!list) return;

    const places = JSON.parse(localStorage.getItem("places") || "[]");
    const query = search.value.trim().toLowerCase();
    list.replaceChildren();

    places.forEach((place, index) => {
      if (!place.area.toLowerCase().includes(query)) return;

      const card = document.createElement("article");
      const title = document.createElement("h3");
      const rent = document.createElement("p");
      const seats = document.createElement("p");

      title.textContent = place.area;
      rent.textContent = "Rent per seat: ৳" + place.rent;
      seats.textContent = place.seats > 0 ? "Empty seats: " + place.seats : "Full";
      card.append(title, rent, seats);

      // Keep the original array index even when a search hides other cards.
      window.addPlaceActions?.(card, place, index);
      list.append(card);
    });

    if (!list.childElementCount) {
      list.textContent = query ? "No matching places." : "No places posted yet.";
    }
  }

  function setup() {
    list = document.getElementById("placeList");
    if (!list) {
      list = document.createElement("section");
      list.id = "placeList";
      (document.querySelector("main") || document.body).append(list);
    }

    search = document.getElementById("areaSearch");
    if (!search) {
      search = document.createElement("input");
      search.id = "areaSearch";
      search.type = "search";
      search.placeholder = "Search by area";
      search.setAttribute("aria-label", "Search by area");
      list.before(search);
    }

    search.addEventListener("input", renderPlaces);
    window.addEventListener("storage", renderPlaces);
    renderPlaces();
  }

  window.renderPlaces = renderPlaces;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();
