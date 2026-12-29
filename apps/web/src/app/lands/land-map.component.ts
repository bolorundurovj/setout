import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  DestroyRef,
  DOCUMENT,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import type { LandBoundary } from '@setout/api-client';
import { ButtonComponent } from '../ui/button.component';
import { boundaryOf, ringOf, type Position } from './land-geo';
import { MapService } from './map.service';

export interface LandPoint {
  lat: number;
  lon: number;
}

function sameBoundary(a: LandBoundary | null, b: LandBoundary | null): boolean {
  return JSON.stringify(a?.coordinates ?? null) === JSON.stringify(b?.coordinates ?? null);
}

const PIN = `<svg viewBox="0 0 24 32" width="24" height="32" aria-hidden="true">
  <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20c0-6.6-5.4-12-12-12z"
        fill="var(--danger, #c0614c)" stroke="white" stroke-width="1.5"/>
  <circle cx="12" cy="12" r="4.5" fill="white"/>
</svg>`;

// A world view until a pin or boundary gives the map somewhere to fit.
const WORLD_CENTRE: L.LatLngTuple = [20, 0];
const WORLD_ZOOM = 2;

let nextMapId = 0;

@Component({
  selector: 'app-land-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent],
  templateUrl: './land-map.component.html',
  styleUrl: './land-map.component.scss',
})
export class LandMapComponent {
  private readonly maps = inject(MapService);
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('canvas');

  readonly point = input<LandPoint | null>(null);
  readonly boundary = input<LandBoundary | null>(null);
  readonly editable = input(false);
  readonly mode = input<'pin' | 'boundary'>('boundary');

  readonly pointChange = output<LandPoint | null>();
  readonly boundaryChange = output<LandBoundary | null>();

  readonly hintId = `land-map-hint-${nextMapId++}`;
  private fitted = false;
  readonly locationError = signal('');
  readonly tilesFailed = signal(false);
  readonly points = signal<Position[]>([]);

  private map: L.Map | null = null;
  private pin: L.Marker | null = null;
  private shape: L.Polygon | null = null;
  private handles: L.Marker[] = [];
  private corners: L.CircleMarker[] = [];

  constructor() {
    const document = inject(DOCUMENT);
    const styles = document.createElement('link');
    styles.rel = 'stylesheet';
    styles.href = 'leaflet.css';
    document.head.append(styles);
    void this.maps.load();
    // Tabs recreate the map on each switch, so the Leaflet instance is removed on destroy.
    inject(DestroyRef).onDestroy(() => {
      styles.remove();
      this.map?.remove();
      this.map = null;
    });
    effect(() => {
      const settings = this.maps.settings();
      const element = this.host().nativeElement;
      if (!this.map) {
        this.map = this.build(element);
      }
      if (settings && !this.map.hasLayer(this.tiles)) {
        this.addTiles(settings.tile_url, settings.attribution);
      }
    });
    // Each effect tracks only its input. draw() reads points(), so tracking it would rerun this
    // on every click and wipe a boundary that does not yet have three points.
    effect(() => {
      const incoming = this.boundary();
      untracked(() => {
        // A boundary equal to what the points already describe is this map's own change coming
        // back, including the null sent while fewer than three points are drawn.
        if (!sameBoundary(incoming, boundaryOf(this.points()))) {
          this.points.set(ringOf(incoming));
        }
        this.draw();
      });
    });
    effect(() => {
      this.point();
      untracked(() => this.draw());
    });
  }

  private tiles: L.TileLayer = L.tileLayer('');

  private build(element: HTMLElement): L.Map {
    const map = L.map(element, { attributionControl: true, zoomControl: false }).setView(
      WORLD_CENTRE,
      WORLD_ZOOM,
    );
    // Top left holds the Location Pin and Boundary switch on the record page.
    L.control.zoom({ position: 'topright' }).addTo(map);
    if (this.editable()) {
      map.on('click', (event: L.LeafletMouseEvent) => this.onClick(event.latlng));
    }
    return map;
  }

  private addTiles(url: string, attribution: string): void {
    this.tiles = L.tileLayer(url, { attribution, maxZoom: 19 });
    this.tiles.on('tileerror', () => this.tilesFailed.set(true));
    this.tiles.addTo(this.map as L.Map);
  }

  // Layers are updated in place, since draw() runs on every click, drag and input change.
  private draw(): void {
    const map = this.map;
    if (!map) {
      return;
    }
    const pinPoint = this.point();
    this.drawPin(map, pinPoint);
    const ring = this.points();
    this.drawShape(map, ring);
    const editingBoundary = this.editable() && this.mode() === 'boundary';
    this.drawHandles(map, editingBoundary ? ring : []);
    this.drawCorners(map, editingBoundary ? [] : ring);
    if (!this.fitted && (this.shape || pinPoint)) {
      this.fitView();
      this.fitted = true;
    }
  }

  private drawPin(map: L.Map, pinPoint: LandPoint | null): void {
    if (!pinPoint) {
      this.pin?.remove();
      this.pin = null;
      return;
    }
    if (this.pin) {
      this.pin.setLatLng([pinPoint.lat, pinPoint.lon]);
      return;
    }
    const pin = L.marker([pinPoint.lat, pinPoint.lon], {
      draggable: this.editable() && this.mode() === 'pin',
      icon: L.divIcon({ html: PIN, className: 'pin', iconSize: [24, 32], iconAnchor: [12, 32] }),
    }).addTo(map);
    pin.on('dragend', () => {
      const moved = pin.getLatLng();
      this.pointChange.emit({ lat: round(moved.lat), lon: round(moved.lng) });
    });
    this.pin = pin;
  }

  private drawShape(map: L.Map, ring: Position[]): void {
    if (ring.length < 3) {
      this.shape?.remove();
      this.shape = null;
      return;
    }
    const latLngs = ring.map(([lon, lat]) => [lat, lon] as L.LatLngTuple);
    if (this.shape) {
      this.shape.setLatLngs(latLngs);
      return;
    }
    this.shape = L.polygon(latLngs, {
      color: 'var(--accent, #22797b)',
      weight: 2.5,
      fillOpacity: 0.2,
    }).addTo(map);
  }

  private drawHandles(map: L.Map, ring: Position[]): void {
    this.handles.splice(ring.length).forEach((handle) => handle.remove());
    ring.forEach(([lon, lat], index) => {
      const handle = this.handles[index];
      if (handle) {
        handle.setLatLng([lat, lon]);
      } else {
        this.handles.push(this.handleAt(map, lat, lon, index));
      }
    });
  }

  // Read-only corners mark the beacons without the drag handles of the editable map.
  private drawCorners(map: L.Map, ring: Position[]): void {
    this.corners.splice(ring.length).forEach((corner) => corner.remove());
    ring.forEach(([lon, lat], index) => {
      const corner = this.corners[index];
      if (corner) {
        corner.setLatLng([lat, lon]);
      } else {
        this.corners.push(
          L.circleMarker([lat, lon], {
            radius: 5,
            weight: 2,
            color: 'var(--accent, #22797b)',
            fillColor: 'var(--surface, #ffffff)',
            fillOpacity: 1,
            interactive: false,
          }).addTo(map),
        );
      }
    });
  }

  private handleAt(map: L.Map, lat: number, lon: number, index: number): L.Marker {
    const handle = L.marker([lat, lon], {
      draggable: true,
      icon: L.divIcon({ className: 'boundary-point', iconSize: [14, 14] }),
    }).addTo(map);
    handle.on('dragend', () => {
      const moved = handle.getLatLng();
      const next = [...this.points()];
      next[index] = [round(moved.lng), round(moved.lat)];
      this.commit(next);
    });
    return handle;
  }

  private fitView(): void {
    const map = this.map;
    if (!map) {
      return;
    }
    if (this.shape) {
      map.fitBounds(this.shape.getBounds(), { padding: [24, 24], maxZoom: 18 });
      return;
    }
    const pinPoint = this.point();
    if (pinPoint) {
      map.setView([pinPoint.lat, pinPoint.lon], 16);
    }
  }

  private onClick(at: L.LatLng): void {
    if (this.mode() === 'pin') {
      this.pointChange.emit({ lat: round(at.lat), lon: round(at.lng) });
      return;
    }
    this.commit([...this.points(), [round(at.lng), round(at.lat)]]);
  }

  private commit(ring: Position[]): void {
    this.points.set(ring);
    this.boundaryChange.emit(boundaryOf(ring));
    this.draw();
  }

  ariaLabel(): string {
    return this.mode() === 'pin' ? 'Location Pin' : 'Boundary';
  }

  undo(): void {
    this.commit(this.points().slice(0, -1));
  }

  clear(): void {
    this.commit([]);
  }

  locate(): void {
    this.locationError.set('');
    if (!navigator.geolocation) {
      this.locationError.set('Location is unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.pointChange.emit({
          lat: round(position.coords.latitude),
          lon: round(position.coords.longitude),
        });
      },
      () => this.locationError.set('Could not find your location. Check location permissions.'),
    );
  }

  dropPin(): void {
    const centre = this.map?.getCenter();
    if (centre) {
      this.pointChange.emit({ lat: round(centre.lat), lon: round(centre.lng) });
    }
  }

  addPointAtCentre(): void {
    const centre = this.map?.getCenter();
    if (centre) {
      this.onClick(centre);
    }
  }

  /** Leaflet pans and zooms the focused map with the keyboard; Enter places at its centre. */
  onCanvasEnter(event: Event): void {
    if (!this.editable() || event.target !== this.host().nativeElement) {
      return;
    }
    event.preventDefault();
    if (this.mode() === 'pin') {
      this.dropPin();
    } else {
      this.addPointAtCentre();
    }
  }

  clearPin(): void {
    this.pointChange.emit(null);
  }
}

/** Seven decimal places is about 1 cm, the precision of the database column. */
function round(value: number): number {
  return Math.round(value * 1e7) / 1e7;
}
