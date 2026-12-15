export function createRouteMap({ esc }) {
  let map = null;
  let tripId = null;
  let markers = new Map();
  let selectedId = null;
  let signature = '';
  let routeKey = '';
  let routeLayers = null;

  function options(trip) {
    const saved = trip.calculatedRoute;
    const ids = trip.items.map((item) => item.id);
    const previous = trip.routeOptions || {
      mode: saved?.mode || 'driving',
      optimize: saved?.optimized || false,
      start_item_id: saved?.start_item_id ?? saved?.stop_ids?.[0],
      end_item_id: saved?.end_item_id ?? saved?.stop_ids?.at(-1)
    };
    trip.routeOptions = {
      mode: previous.mode,
      optimize: previous.optimize,
      start_item_id: ids.includes(String(previous.start_item_id))
        ? String(previous.start_item_id)
        : ids[0],
      end_item_id: ids.includes(String(previous.end_item_id))
        ? String(previous.end_item_id)
        : ids.at(-1)
    };
    return trip.routeOptions;
  }

  function validation(trip) {
    const settings = options(trip);
    const limit = settings.optimize ? 12 : 50;
    if (trip.items.length < 2) return 'Добавьте минимум две остановки.';
    if (trip.items.length > limit)
      return `Допускается до ${limit} остановок${settings.optimize ? ' при оптимизации' : ''}.`;
    if (settings.start_item_id === settings.end_item_id)
      return 'Начало и конец должны различаться.';
    return '';
  }

  function readSettings(trip) {
    trip.routeOptions = {
      mode: document.querySelector('#route-mode').value,
      optimize: document.querySelector('#route-optimize').checked,
      start_item_id: document.querySelector('#route-start').value,
      end_item_id: document.querySelector('#route-end').value
    };
    const error = validation(trip);
    document.querySelector('#route-validation').textContent = error;
    document.querySelector('[data-action="calculate-route"]').disabled = Boolean(
      error || trip.routeBusy
    );
    return trip.routeOptions;
  }

  function panel(trip, city) {
    const settings = options(trip);
    const route = trip.calculatedRoute;
    const optionList = (selected) =>
      trip.items
        .map((item) => {
          const place = city.places.find((place) => place.id === item.placeId);
          return `
            <option value="${item.id}" ${selected === item.id ? 'selected' : ''}>${esc(place?.name || 'Место недоступно')}</option>
          `;
        })
        .join('');
    return `
      <section class="panel route-map-panel">
        <h3>
          Карта маршрута
        </h3>
        <div id="trip-map" class="trip-map" role="region" aria-label="Карта остановок поездки">
        </div>
        <p id="map-error" class="form-error" role="status"></p>
        <div id="route-settings" class="form-stack">
          <label
          >
            Как добраться
            <select id="route-mode" ${trip.routeBusy ? 'disabled' : ''}>
              <option value="driving" ${settings.mode === 'driving' ? 'selected' : ''}>На машине</option>
              <option value="walking" ${settings.mode === 'walking' ? 'selected' : ''}>Пешком</option>
            </select>
          </label>
          <div class="form-row">
            <label
            >
              Начало<select id="route-start" ${trip.routeBusy ? 'disabled' : ''}>
                ${optionList(settings.start_item_id)}
              </select>
            </label>
            <label
            >
              Конец<select id="route-end" ${trip.routeBusy ? 'disabled' : ''}>
                ${optionList(settings.end_item_id)}
              </select>
            </label>
          </div>
          <label class="route-checkbox">
            <input id="route-optimize" type="checkbox" ${settings.optimize ? 'checked' : ''} ${trip.routeBusy ? 'disabled' : ''} />
            Оптимизировать порядок по времени
          </label>
          <p>
            Без оптимизации промежуточные остановки идут в порядке списка. Оптимизация сохраняет отдельный
            путь и не меняет список.
          </p>
          <p id="route-validation" class="form-error" role="status">${validation(trip)}</p>
          <button
            type="button"
            class="btn btn-primary"
            data-action="calculate-route"
            ${validation(trip) || trip.routeBusy ? 'disabled' : ''}
          >
            ${trip.routeBusy ? 'Рассчитываем маршрут…' : route ? 'Пересчитать маршрут' : 'Рассчитать маршрут'}
          </button>
        </div>
        ${trip.routeError ? `<p class="form-error" role="alert">${esc(trip.routeError)}</p>` : ''}
        ${
    route
      ? `
        <div class="route-result" role="status">
          <strong>${esc(route.distance_km)} км · ${esc(route.duration_minutes)} мин</strong>
          <p>
            ${route.mode === 'driving' ? 'На машине' : 'Пешком'}
            ${route.optimized ? ' · Порядок оптимизирован' : ''}
          </p>
          <p>Рассчитан ${esc(new Date(route.calculated_at).toLocaleString('ru-RU'))}</p>
          <ol>
            ${(route.stop_ids || [])
      .map((id) => {
        const item = trip.items.find((item) => item.id === String(id));
        const place = city.places.find((place) => place.id === item?.placeId);
        return `
          <li>
            <button type="button" class="text-button" data-action="focus-stop" data-id="${Number(id)}">
              ${esc(place?.name || 'Место недоступно')}
            </button>
          </li>
        `;
      })
      .join('')}
          </ol>
        </div>
      `
      : `<p class="route-empty">${trip.routeError ? 'Сохранённый путь недоступен. Попробуйте рассчитать маршрут снова.' : 'Путь ещё не рассчитан. Выберите настройки и нажмите «Рассчитать маршрут».'}</p>`
  }
      </section>
    `;
  }

  function selectStop(id) {
    selectedId = String(id);
    for (const [itemId, marker] of markers) {
      marker.getElement()?.classList.toggle('selected', itemId === selectedId);
      marker.setZIndexOffset(itemId === selectedId ? 1000 : 0);
    }
    document.querySelectorAll('.route-stop').forEach((element) => {
      element.classList.toggle('selected', element.dataset.itemId === selectedId);
    });
    const marker = markers.get(selectedId);
    if (marker) {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 15), { animate: false });
      marker.openPopup();
    }
  }

  function mount(trip, city) {
    const container = document.querySelector('#trip-map');
    if (!trip || !container) {
      if (map) map.remove();
      map = null;
      tripId = null;
      signature = '';
      return;
    }
    if (!window.L) {
      document.querySelector('#map-error').textContent =
        'Карта не загрузилась. Проверьте соединение и обновите страницу.';
      return;
    }
    if (map && tripId === trip.id) {
      container.replaceWith(map.getContainer());
      map.invalidateSize();
    } else {
      if (map) map.remove();
      map = L.map(container).setView([city.lat, city.lon], 13);
      tripId = trip.id;
      selectedId = null;
      signature = '';
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      })
        .on('tileerror', () => {
          const error = document.querySelector('#map-error');
          if (error)
            error.textContent =
              'Подложка карты недоступна. Попробуйте обновить страницу позже.';
        })
        .addTo(map);
      routeLayers = L.featureGroup().addTo(map);
    }
    const nextRouteKey = JSON.stringify(trip.calculatedRoute);
    if (routeKey !== nextRouteKey) selectedId = null;
    routeKey = nextRouteKey;
    const next = JSON.stringify([trip.items, city.places, trip.calculatedRoute]);
    if (signature === next) {
      if (selectedId && markers.has(selectedId)) selectStop(selectedId);
      return;
    }
    signature = next;
    routeLayers.clearLayers();
    markers = new Map();
    const order =
      trip.calculatedRoute?.stop_ids?.map(String) || trip.items.map((item) => item.id);
    for (const item of trip.items) {
      const place = city.places.find((place) => place.id === item.placeId);
      if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon)) continue;
      const number = order.indexOf(item.id) + 1;
      const marker = L.marker([place.lat, place.lon], {
        title: `${number || item.position}. ${place.name} · ${item.visited ? 'Посещено' : 'Не посещено'}`,
        icon: L.divIcon({
          className: `route-map-marker ${item.visited ? 'visited' : ''}`,
          html: `<span>${number || item.position}</span>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        })
      }).bindPopup(
        `<strong>${esc(place.name)}</strong><br>${item.visited ? 'Посещено' : 'Не посещено'}`
      );
      marker.bindTooltip(esc(place.name), { direction: 'top' });
      marker.on('click', () => selectStop(item.id));
      marker.addTo(routeLayers);
      markers.set(item.id, marker);
    }
    if (trip.calculatedRoute?.geometry) {
      L.geoJSON(trip.calculatedRoute.geometry, {
        style: { color: '#335d51', weight: 5 }
      }).addTo(routeLayers);
    }
    if (routeLayers.getLayers().length)
      map.fitBounds(routeLayers.getBounds(), { padding: [25, 25], maxZoom: 15 });
    if (selectedId && markers.has(selectedId)) selectStop(selectedId);
  }

  return { panel, mount, selectStop, readSettings, validation };
}
