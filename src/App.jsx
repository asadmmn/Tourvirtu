import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, Expand, Eye,
  Globe2, Info, MapPin, Maximize2, Minus, MousePointer2, Plus,
  RotateCcw, RotateCw, Search, Smartphone, X, Footprints, ChevronRight
} from 'lucide-react';
import { PLACES } from './data/places.js';

function PanoramaViewer({ place, onReady, onError, onDirection }) {
  const mountRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !place?.panorama) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, Math.max(mount.clientWidth, 1) / Math.max(mount.clientHeight, 1), 0.1, 1100);
    camera.position.set(0, 0, 0.1);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.rotateSpeed = -0.28;
    controls.minDistance = 0.1;
    controls.maxDistance = 0.1;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controlsRef.current = controls;
    cameraRef.current = camera;

    const geometry = new THREE.SphereGeometry(500, 72, 48);
    geometry.scale(-1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x28313b });
    scene.add(new THREE.Mesh(geometry, material));

    const handleZoom = (event) => {
      camera.fov = 75 * (100 / event.detail);
      camera.updateProjectionMatrix();
    };
    window.addEventListener('tourvirtu:zoom', handleZoom);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(place.panorama, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      material.map = texture;
      material.color.set(0xffffff);
      material.needsUpdate = true;
      onReady?.();
    }, undefined, (error) => onError?.(error));

    const resize = () => {
      camera.aspect = Math.max(mount.clientWidth, 1) / Math.max(mount.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);

    let frame;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onStart = () => setDragging(true);
    const onEnd = () => setDragging(false);
    renderer.domElement.addEventListener('pointerdown', onStart);
    window.addEventListener('pointerup', onEnd);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onStart);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('tourvirtu:zoom', handleZoom);
      controls.dispose();
      geometry.dispose();
      material.map?.dispose();
      material.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, [place?.id, place?.panorama, onReady, onError]);

  useEffect(() => {
    if (!onDirection) return;
    onDirection.current = (direction) => {
      const controls = controlsRef.current;
      const camera = cameraRef.current;
      if (!controls || !camera) return;
      if (direction === 'reset') {
        camera.position.set(0, 0, 0.1);
        controls.target.set(0, 0, 0);
        camera.fov = 75;
        camera.updateProjectionMatrix();
        controls.update();
        return;
      }
      const offset = new THREE.Vector3().copy(camera.position).sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      if (direction === 'left') spherical.theta += Math.PI / 2;
      if (direction === 'right') spherical.theta -= Math.PI / 2;
      if (direction === 'up') spherical.phi = Math.max(0.08, spherical.phi - Math.PI / 2);
      if (direction === 'down') spherical.phi = Math.min(Math.PI - 0.08, spherical.phi + Math.PI / 2);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    };
  }, [onDirection]);

  return <div className={`panorama-canvas ${dragging ? 'is-dragging' : ''}`} ref={mountRef} />;
}

function App() {
  const [selectedId, setSelectedId] = useState(PLACES[0].id);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [showInfo, setShowInfo] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const directionRef = useRef(null);
  const viewerRef = useRef(null);

  const selectedPlace = PLACES.find((place) => place.id === selectedId) || PLACES[0];
  const categories = ['All', ...new Set(PLACES.map((place) => place.category))];
  const filteredPlaces = PLACES.filter((place) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [place.name, place.city, place.country, place.category, place.description].join(' ').toLowerCase().includes(term);
    return matchesSearch && (category === 'All' || place.category === category);
  });
  const selectedIndex = PLACES.findIndex((place) => place.id === selectedId);

  const handleReady = useCallback(() => { setLoaded(true); setError(false); }, []);
  const handleError = useCallback(() => { setError(true); setLoaded(false); }, []);

  useEffect(() => {
    setLoaded(false);
    setError(false);
    setZoom(100);
    window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: 100 }));
  }, [selectedId]);

  const choosePlace = (id, scroll = false) => {
    setSelectedId(id);
    setShowInfo(false);
    if (scroll) window.setTimeout(() => document.getElementById('tour-player')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const moveStop = (step) => {
    const next = (selectedIndex + step + PLACES.length) % PLACES.length;
    choosePlace(PLACES[next].id);
  };

  const rotate = (direction) => directionRef.current?.(direction);
  const changeZoom = (amount) => {
    setZoom((value) => {
      const next = Math.max(100, Math.min(180, value + amount));
      window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: next }));
      return next;
    });
  };

  const toggleFullscreen = async () => {
    const target = viewerRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) await target.requestFullscreen();
      else await document.exitFullscreen();
    } catch { /* Fullscreen is not supported in every browser. */ }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Tourvirtu home">
          <span className="brand-mark"><Globe2 size={19} strokeWidth={2.2} /></span>
          <span>tour<span>virtu</span></span>
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <a className="active" href="#destinations">Discover</a>
          <a href="#tour-player">360° tours</a>
          <a href="#how-it-works">How it works</a>
          <a href="https://github.com/asadmmn/Tourvirtu" target="_blank" rel="noreferrer">GitHub ↗</a>
        </nav>
        <div className="top-actions"><span className="beta-pill">BETA PREVIEW</span><a className="nav-cta" href="#destinations">Explore places <ArrowRight size={15} /></a></div>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> REAL PLACES · IMMERSIVE 360°</div>
          <h1>The world is closer<br /><em>than you think.</em></h1>
          <p className="hero-description">Find a place, step into a real panoramic viewpoint and explore every direction. Your next adventure starts right here.</p>
          <div className="hero-meta"><span><Eye size={15} /> Real-world 360° scenes</span><span className="meta-divider" /><span><MousePointer2 size={15} /> Explore at your pace</span></div>
        </div>
        <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-glow" />
        <div className="hero-index"><span>01</span> / FIND YOUR NEXT VIEW</div>
      </section>

      <section className="destinations-section" id="destinations">
        <div className="discover-heading">
          <div><div className="eyebrow muted-eyebrow">DISCOVER THE WORLD</div><h2>Where do you want to go?</h2><p>Search real places and open their 360° viewpoints.</p></div>
          <div className="place-count"><strong>{PLACES.length}</strong><span>360° viewpoints<br />available now</span></div>
        </div>
        <div className="discover-tools">
          <label className="place-search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a place, city or landmark…" aria-label="Search places" /><kbd>/</kbd></label>
          <div className="category-filters">{categories.map((item) => <button key={item} className={category === item ? 'filter-chip selected' : 'filter-chip'} onClick={() => setCategory(item)}>{item}</button>)}</div>
        </div>
        <div className="place-grid">
          {filteredPlaces.map((place, index) => (
            <article className="place-card" key={place.id}>
              <button className="place-image-button" onClick={() => choosePlace(place.id, true)} aria-label={`Explore ${place.name} in 360 degrees`}>
                <img src={place.cover} alt={place.name} loading={index > 2 ? 'lazy' : 'eager'} />
                <span className="image-badge"><Compass size={13} /> 360° VIEW</span>
                <span className="place-open"><Expand size={17} /></span>
              </button>
              <div className="place-card-body">
                <div className="place-location"><MapPin size={13} /> {place.city}, {place.country}</div>
                <h3>{place.name}</h3>
                <p>{place.description}</p>
                <div className="place-card-footer"><span>{place.category}</span><button onClick={() => choosePlace(place.id, true)}>Explore place <ChevronRight size={15} /></button></div>
              </div>
            </article>
          ))}
          {filteredPlaces.length === 0 && <div className="empty-search"><Search size={24} /><strong>No places found</strong><span>Try another landmark, city or category.</span><button onClick={() => { setSearch(''); setCategory('All'); }}>Clear search</button></div>}
        </div>
      </section>

      <section className="tour-section" id="tour-player" aria-label="Interactive virtual tour">
        <div className="section-heading">
          <div><div className="eyebrow muted-eyebrow">YOU ARE EXPLORING · {selectedPlace.city.toUpperCase()}</div><h2>{selectedPlace.name}</h2><p className="tour-subtitle">{selectedPlace.description}</p></div>
          <div className="tour-status"><span className={loaded ? 'status-dot live' : 'status-dot'} />{loaded ? '360° scene ready' : error ? 'Scene unavailable' : 'Loading 360° scene'}</div>
        </div>

        <div className="tour-layout">
          <div className="viewer-column">
            <div className="viewer-frame" ref={viewerRef}>
              <PanoramaViewer key={selectedPlace.id} place={selectedPlace} onReady={handleReady} onError={handleError} onDirection={directionRef} />
              {!loaded && !error && <div className="viewer-loading"><div className="loader-ring" /><span>Loading {selectedPlace.name}…</span></div>}
              {error && <div className="viewer-loading"><Info size={22} /><span>This panorama could not load. Try another viewpoint or refresh the page.</span></div>}
              <div className="viewer-topline"><span className="scene-chip"><span className="scene-chip-dot" /> {selectedPlace.name.toUpperCase()}</span><button className="icon-button glass-button" onClick={() => setShowInfo(!showInfo)} aria-label="Tour information"><Info size={17} /></button></div>
              <div className="viewer-bottomline"><div className="view-hint"><MousePointer2 size={14} /> Drag to look around</div><button className="icon-button glass-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen"><Expand size={16} /></button></div>
              {showInfo && <div className="info-popover"><button onClick={() => setShowInfo(false)} aria-label="Close information"><X size={14} /></button><strong>About this viewpoint</strong><p>{selectedPlace.description} Panoramic image by {selectedPlace.author}. Open the image source for details and licensing.</p><a href={selectedPlace.source} target="_blank" rel="noreferrer">View image source ↗</a></div>}
            </div>
            <div className="viewer-caption"><span><Compass size={15} /> 360° PANORAMIC VIEW</span><span>Drag · rotate · zoom · explore</span></div>
            <div className="stop-navigation">
              <button className="stop-nav-button" onClick={() => moveStop(-1)}><ArrowLeft size={16} /><span><small>PREVIOUS VIEWPOINT</small>{PLACES[(selectedIndex - 1 + PLACES.length) % PLACES.length].name}</span></button>
              <div className="stop-progress"><span>STOP {String(selectedIndex + 1).padStart(2, '0')} / {String(PLACES.length).padStart(2, '0')}</span><div>{PLACES.map((place) => <button key={place.id} aria-label={`Go to ${place.name}`} className={place.id === selectedId ? 'progress-dot active' : 'progress-dot'} onClick={() => choosePlace(place.id)} />)}</div></div>
              <button className="stop-nav-button next-stop" onClick={() => moveStop(1)}><span><small>NEXT VIEWPOINT</small>{PLACES[(selectedIndex + 1) % PLACES.length].name}</span><ArrowRight size={16} /></button>
            </div>
            <div className="image-credit">360° image: {selectedPlace.author} · <a href={selectedPlace.source} target="_blank" rel="noreferrer">Wikimedia Commons</a> · <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a></div>
          </div>

          <aside className="control-panel">
            <div className="panel-header"><div><span className="panel-kicker">YOUR VIEW</span><h3>Explore controls</h3></div><span className="control-live"><span /> LIVE</span></div>
            <div className="control-group"><div className="control-label"><span>Direction</span><small>Turn by 90°</small></div>
              <div className="direction-pad">
                <button className="direction-btn up" onClick={() => rotate('up')} aria-label="Look up"><ArrowUp /></button>
                <button className="direction-btn left" onClick={() => rotate('left')} aria-label="Turn left"><ArrowLeft /></button>
                <div className="direction-center"><Compass size={22} /><span>360°</span></div>
                <button className="direction-btn right" onClick={() => rotate('right')} aria-label="Turn right"><ArrowRight /></button>
                <button className="direction-btn down" onClick={() => rotate('down')} aria-label="Look down"><ArrowDown /></button>
              </div><p className="control-helper">Look around the full panorama.</p>
            </div>
            <div className="panel-divider" />
            <div className="control-group zoom-group"><div className="control-label"><span>Zoom</span><strong>{zoom}%</strong></div>
              <div className="zoom-controls"><button className="zoom-button" onClick={() => changeZoom(-8)} aria-label="Zoom out"><Minus size={17} /></button><input aria-label="Zoom level" type="range" min="100" max="180" value={zoom} onChange={(event) => { const value = Number(event.target.value); setZoom(value); window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: value })); }} /><button className="zoom-button" onClick={() => changeZoom(8)} aria-label="Zoom in"><Plus size={17} /></button></div>
            </div>
            <div className="panel-divider" />
            <div className="control-group"><div className="control-label"><span>Quick actions</span></div><div className="quick-actions"><button onClick={() => { setZoom(100); window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: 100 })); rotate('reset'); }}><RotateCcw size={15} /> Reset view</button><button onClick={toggleFullscreen}><Maximize2 size={15} /> Fullscreen</button></div></div>
            <div className="panel-tip"><Smartphone size={17} /><span><strong>On mobile?</strong> Drag with one finger to look around. Use the zoom slider for closer views.</span></div>
          </aside>
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="how-heading"><div className="eyebrow muted-eyebrow">MADE TO FEEL NATURAL</div><h2>Explore beyond the postcard.</h2><p>Choose a real place, enter its panoramic viewpoint and look around freely.</p></div>
        <div className="feature-grid">
          <article className="feature-card"><div className="feature-icon"><Search /></div><h3>Find real places</h3><p>Search by landmark, city or category to discover available 360° scenes.</p></article>
          <article className="feature-card"><div className="feature-icon"><Footprints /></div><h3>Move between viewpoints</h3><p>Follow the curated stops and jump to another panoramic viewpoint in the tour.</p></article>
          <article className="feature-card"><div className="feature-icon"><Compass /></div><h3>Look every direction</h3><p>Drag, turn, zoom and use fullscreen to explore each scene at your own pace.</p></article>
        </div>
        <p className="tour-disclaimer">Current preview uses individual 360° viewpoints. Moving between stops changes location; continuous street-level walking and live map-based routing will be added with a dedicated street-view data provider.</p>
      </section>

      <footer className="footer"><a className="brand" href="#home"><span className="brand-mark"><Globe2 size={17} /></span><span>tour<span>virtu</span></span></a><span>Explore beyond the frame.</span><span>Open-source project · Built for the curious</span></footer>
    </main>
  );
}

export default App;
