import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, Expand, Eye,
  Globe2, Info, Maximize2, Minus, MousePointer2, Plus, RotateCcw,
  RotateCw, Smartphone, Volume2, X
} from 'lucide-react';

const PANORAMA = 'https://photo-sphere-viewer-data.netlify.app/assets/sphere.jpg';

function PanoramaViewer({ onReady, onError, onDirection }) {
  const mountRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, mount.clientWidth / mount.clientHeight, 0.1, 1100);
    camera.position.set(0, 0, 0.1);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.rotateSpeed = -0.28;
    controls.minDistance = 0.1;
    controls.maxDistance = 0.1;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controlsRef.current = controls;
    cameraRef.current = camera;
    rendererRef.current = renderer;

    const geometry = new THREE.SphereGeometry(500, 72, 48);
    geometry.scale(-1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x28313b });
    const sphere = new THREE.Mesh(geometry, material);
    scene.add(sphere);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(PANORAMA, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      material.map = texture;
      material.color.set(0xffffff);
      material.needsUpdate = true;
      onReady?.();
    }, undefined, (error) => {
      onError?.(error);
    });

    const resize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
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
      controls.dispose();
      geometry.dispose();
      material.map?.dispose();
      material.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      controlsRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
    };
  }, [onReady, onError]);

  useEffect(() => {
    if (!onDirection) return;
    onDirection.current = (direction) => {
      const controls = controlsRef.current;
      if (!controls) return;
      const offset = new THREE.Vector3();
      offset.copy(cameraRef.current.position).sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      if (direction === 'left') spherical.theta += Math.PI / 2;
      if (direction === 'right') spherical.theta -= Math.PI / 2;
      if (direction === 'up') spherical.phi = Math.max(0.08, spherical.phi - Math.PI / 2);
      if (direction === 'down') spherical.phi = Math.min(Math.PI - 0.08, spherical.phi + Math.PI / 2);
      offset.setFromSpherical(spherical);
      cameraRef.current.position.copy(controls.target).add(offset);
      controls.update();
    };
  }, [onDirection]);

  return <div className={`panorama-canvas ${dragging ? 'is-dragging' : ''}`} ref={mountRef} />;
}

function App() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(75);
  const [showInfo, setShowInfo] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const directionRef = useRef(null);
  const viewerRef = useRef(null);

  const rotate = (direction) => directionRef.current?.(direction);
  const changeZoom = (amount) => {
    setZoom((value) => {
      const next = Math.max(45, Math.min(100, value + amount));
      const camera = viewerRef.current?.querySelector('canvas');
      // The viewer's field of view is controlled by the keyboard shortcuts and zoom UI.
      window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: next }));
      return next;
    });
  };

  useEffect(() => {
    const handleZoom = (event) => {
      const canvas = viewerRef.current?.querySelector('canvas');
      if (!canvas) return;
      // A CSS scale keeps zoom smooth while preserving the spherical camera view.
      canvas.style.transform = `scale(${100 / event.detail})`;
    };
    window.addEventListener('tourvirtu:zoom', handleZoom);
    return () => window.removeEventListener('tourvirtu:zoom', handleZoom);
  }, []);

  const toggleFullscreen = async () => {
    const target = viewerRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      setFullscreen(false);
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Tourvirtu home">
          <span className="brand-mark"><Globe2 size={19} strokeWidth={2.2} /></span>
          <span>tour<span>virtu</span></span>
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <a className="active" href="#explore">Explore</a>
          <a href="#how-it-works">How it works</a>
          <a href="https://github.com/asadmmn/Tourvirtu" target="_blank" rel="noreferrer">GitHub ↗</a>
        </nav>
        <div className="top-actions">
          <span className="beta-pill">BETA PREVIEW</span>
          <a className="nav-cta" href="#explore">Launch demo <ArrowRight size={15} /></a>
        </div>
      </header>

      <section className="hero" id="explore">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A new way to experience places</div>
          <h1>Don't just see a place.<br /><em>Step inside.</em></h1>
          <p className="hero-description">Explore immersive spaces in every direction. Look around, discover details and move through places — all from your screen.</p>
          <div className="hero-meta">
            <span><Eye size={15} /> Interactive 360° experience</span>
            <span className="meta-divider" />
            <span><MousePointer2 size={15} /> You control the view</span>
          </div>
        </div>
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />
        <div className="hero-glow" />
        <div className="hero-index"><span>01</span> / EXPLORE WITHOUT LIMITS</div>
      </section>

      <section className="tour-section" aria-label="Interactive virtual tour">
        <div className="section-heading">
          <div>
            <div className="eyebrow muted-eyebrow">LIVE DEMO · SAMPLE ENVIRONMENT</div>
            <h2>Explore the space</h2>
          </div>
          <div className="tour-status"><span className={loaded ? 'status-dot live' : 'status-dot'} />{loaded ? '360° scene ready' : 'Loading panorama'}</div>
        </div>

        <div className={`tour-layout ${fullscreen ? 'fullscreen-active' : ''}`}>
          <div className="viewer-column">
            <div className="viewer-frame" ref={viewerRef}>
              <PanoramaViewer onReady={() => setLoaded(true)} onError={() => setError(true)} onDirection={directionRef} />
              {!loaded && !error && <div className="viewer-loading"><div className="loader-ring" /><span>Preparing your view…</span></div>}
              {error && <div className="viewer-loading"><Info size={22} /><span>Panorama could not load. Check your connection and refresh.</span></div>}
              <div className="viewer-topline">
                <span className="scene-chip"><span className="scene-chip-dot" /> DEMO SPACE</span>
                <button className="icon-button glass-button" onClick={() => setShowInfo(!showInfo)} aria-label="Tour information"><Info size={17} /></button>
              </div>
              <div className="viewer-bottomline">
                <div className="view-hint"><MousePointer2 size={14} /> Drag to look around</div>
                <button className="icon-button glass-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen"><Expand size={16} /></button>
              </div>
              {showInfo && <div className="info-popover"><button onClick={() => setShowInfo(false)} aria-label="Close information"><X size={14} /></button><strong>Welcome to the demo</strong><p>Drag the panorama to look in any direction. Use the controls to turn by 90° or zoom in for a closer look.</p></div>}
            </div>
            <div className="viewer-caption"><span><Compass size={15} /> 360° PANORAMIC VIEW</span><span>Use mouse, touch or the controls</span></div>
          </div>

          <aside className="control-panel">
            <div className="panel-header"><div><span className="panel-kicker">YOUR VIEW</span><h3>Explore controls</h3></div><span className="control-live"><span /> LIVE</span></div>
            <div className="control-group">
              <div className="control-label"><span>Direction</span><small>Turn by 90°</small></div>
              <div className="direction-pad">
                <button className="direction-btn up" onClick={() => rotate('up')} aria-label="Look up"><ArrowUp /></button>
                <button className="direction-btn left" onClick={() => rotate('left')} aria-label="Turn left 90 degrees"><ArrowLeft /></button>
                <div className="direction-center"><Compass size={22} /><span>360°</span></div>
                <button className="direction-btn right" onClick={() => rotate('right')} aria-label="Turn right 90 degrees"><ArrowRight /></button>
                <button className="direction-btn down" onClick={() => rotate('down')} aria-label="Look down"><ArrowDown /></button>
              </div>
              <p className="control-helper">Each arrow moves your viewpoint by a quarter turn.</p>
            </div>
            <div className="panel-divider" />
            <div className="control-group zoom-group">
              <div className="control-label"><span>Zoom</span><strong>{Math.round((100 - zoom) / 55 * 100 + 100)}%</strong></div>
              <div className="zoom-controls">
                <button className="zoom-button" onClick={() => changeZoom(8)} aria-label="Zoom in"><Plus size={17} /></button>
                <input aria-label="Zoom level" type="range" min="45" max="100" value={zoom} onChange={(event) => { setZoom(Number(event.target.value)); window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: Number(event.target.value) })); }} />
                <button className="zoom-button" onClick={() => changeZoom(-8)} aria-label="Zoom out"><Minus size={17} /></button>
              </div>
            </div>
            <div className="panel-divider" />
            <div className="control-group">
              <div className="control-label"><span>Quick actions</span></div>
              <div className="quick-actions">
                <button onClick={() => { setZoom(75); window.dispatchEvent(new CustomEvent('tourvirtu:zoom', { detail: 75 })); rotate('right'); }}><RotateCcw size={15} /> Reset view</button>
                <button onClick={toggleFullscreen}><Maximize2 size={15} /> Fullscreen</button>
              </div>
            </div>
            <div className="panel-tip"><Smartphone size={17} /><span><strong>On mobile?</strong> Drag with one finger to explore. Pinch support is coming next.</span></div>
          </aside>
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="how-heading"><div className="eyebrow muted-eyebrow">MADE TO FEEL NATURAL</div><h2>Explore at your own pace.</h2><p>No fixed camera. No scripted path. Just you and the place.</p></div>
        <div className="feature-grid">
          <article className="feature-card"><div className="feature-icon"><MousePointer2 /></div><h3>Look around freely</h3><p>Drag in any direction to explore a full 360° panoramic environment.</p></article>
          <article className="feature-card"><div className="feature-icon"><RotateCw /></div><h3>Turn with precision</h3><p>Use directional controls to make exact 90° turns and orient yourself.</p></article>
          <article className="feature-card"><div className="feature-icon"><Expand /></div><h3>Get closer</h3><p>Zoom into the view and switch to fullscreen for a more immersive visit.</p></article>
        </div>
      </section>

      <footer className="footer"><a className="brand" href="#"><span className="brand-mark"><Globe2 size={17} /></span><span>tour<span>virtu</span></span></a><span>Explore beyond the frame.</span><span>Open-source project · Built for the curious</span></footer>
    </main>
  );
}

export default App;
