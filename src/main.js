import { DotLottie } from '@lottiefiles/dotlottie-web';
import { Howl } from "howler";

import * as THREE from "three";
import { gsap } from "gsap";
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Capsule } from "three/addons/math/Capsule.js";
import { Octree } from 'three/addons/math/Octree.js';
import { textureLevel } from "three/tsl";

const canvas = document.getElementById("app-canva");
const popupScreenElement = document.querySelector(".popup-screen");
const popupTitleElement = document.querySelector(".popup-title");
const popupDescriptionElement = document.querySelector(".popup-description");
const popupLinkContainerElement = document.querySelector(".popup-link-container");
const popupLinkElement = document.querySelector(".popup-link");
const popupExitButtonElement = document.querySelector(".popup-exit-button");
const infoBoardElement = document.querySelector(".info-board");
const loadingScreenElement = document.querySelector(".loading-screen");

const revealInfoBoardButtonElement = document.querySelector(".info-board-button");
const changeModeButtonElement = document.querySelector(".change-mode-button");

const dotLottie = new DotLottie({
    autoplay: true,
    loop: true,
    canvas: document.querySelector('#dotlottie-canvas-loading'),
    src: "/loading-animation.lottie", // replace with your .lottie or .json file URL
});

const moveSound = new Howl({
  src: ["jump-sound.mp3"],
  volume: 0.08,
  preload: true,
});

const pokemonSound = new Howl({
  src: ["pokemon-sound.mp3"],
  volume: 0.75,
  preload: true,
});

const interactSound = new Howl({
  src: ["interact-sound.mp3"],
  volume: 0.3,
  preload: true,
});

const theme = new Howl({
  src: ["theme-music.mp3"],
  volume: 0.08,
  preload: true,
  loop: true
});

const sizes = {
  width: window.innerWidth,
  height: window.innerHeight
};

//? Character
const character = {
  instance: null,
  moveDuration: 0.2,
  isAboveGround: false
};


let SHIFT_HOLD = false;
let MODE = "DAY";

let GRAVITY = 40;
let MOVEMENT_SPEED = 6;
let JUMP_INITIAL_SPEED = 4;
let CAPSULE_RADIUS = 0.35;
let CAPSULE_HEIGHT = 1.35;
let targetRotation = 0;

const characterCollider = new Capsule(
  new THREE.Vector3(0, CAPSULE_RADIUS, 0),
  new THREE.Vector3(0, CAPSULE_HEIGHT, 0),
  CAPSULE_RADIUS
);

const octree = new Octree();

const characterOriginalPosition = new THREE.Vector3();
const characterVelocity = new THREE.Vector3(0, 0, 0);
const characterStoredVelocity = new THREE.Vector3(0, 0, 0);

const pokemon = {
    movementDistance: 2,
    isMoving: false,
    moveDuration: 0.7
};

const ducks = {
  instances: [],
  loopDuration: 10
}

//? Pointer, raycasting, and content object based on objectHovered
let hoveredOverObject = "";
const interactObjectNames = [
  "Duck",
  "Duck001",
  "Duck002",
  "BillBoard",
  "BillBoard001",
  "BillBoard002",
  "DonaldTrump",
  "Computer",
  "Pikachu",
  "Squirtle",
  "Charmander"
];

const interactObjectContent = {
  "BillBoard": {
    title: "MAKE AMERICA GREAT AGAIN",
    description:
      `
      Scholars are still debating whether this slogan was a political campaign, a lifestyle brand, 
      or a naturally occurring force of nature. Regardless, it became one of the most 
      recognizable phrases of the 21st century.
      `,
  },

  "BillBoard001": {
    title: "A Historical American Moment",
    description:
      `
      Historians, journalists, and thousands of confused Twitter users gathered to witness an event so significant 
      that everyone's uncle suddenly became a constitutional expert overnight.
      `,
  },

  "BillBoard002": {
    title: "Become Ultra MAGA Today!",
    description:
      `
      Benefits may include excessive flag ownership, spontaneous political debates at family gatherings, 
      and the uncontrollable urge to post in all caps. Side effects vary by state.
      `,
    link: ""
  },

  "DonaldTrump": {
    title: "Donald J. Trump",
    description:
      `
      Businessman. Television personality. President. Internet main character. Few individuals 
      have generated as many headlines, memes, debates, documentaries, and Thanksgiving arguments as Donald Trump.
      `,
    link: "https://truthsocial.com/@realDonaldTrump"
  },

  "Computer": {
    title: "Witch on Broomstick",
    description:
      `
      This is just a game I made over 1 months to practice my progrmming skills. Enjoy❤️
      `,
    link: "https://longdn.itch.io/witch-on-broomstick"
  },
};

let interactObjects = [];
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

//? Setting up three.js. Containing a camera, a scene, and a renderer
const scene = new THREE.Scene();
let aspect = sizes.width / sizes.height;
let frustum = 50;
const camera = new THREE.OrthographicCamera(frustum * aspect / - 2, frustum * aspect / 2, frustum / 2, frustum / - 2, 1, 1000);

camera.position.x = 0;
camera.position.y = 0;
camera.position.z = 0;
camera.zoom = 2;
camera.updateProjectionMatrix();
const cameraOffset = new THREE.Vector3(55, 45, -10);

const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.setSize(sizes.width, sizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
//? Turn on shadow mapping
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.enabled = true;
//? Adjust tone mapping for different color
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.5;

//? Adding the scene from the blender file into our scene by using GLTFLoader
//? Loading Manager
const manager = new THREE.LoadingManager();
manager.onLoad = () => {
  loadingScreenElement.classList.add("hidden");
  theme.play();
};

//? Loader
const loader = new GLTFLoader( manager );
loader.load( 'exported-portfolio-blend.glb', function ( gltf ) {

  console.log(gltf);

  gltf.scene.traverse((children) => {

    if (children.isMesh && children.parent.name !== "CollisionLevel") {
      children.castShadow = true;
      children.receiveShadow = true;
      children.material.metalness = 0.3;
    };

    if (children.isGroup && interactObjectNames.includes(children.name)) {
      interactObjects.push(children);
    };

    if (children.isGroup && children.name === "girl001") {
      character.instance = children;
      characterCollider.start.copy(children.position).add(new THREE.Vector3(0, CAPSULE_RADIUS, 0));
      characterCollider.end.copy(children.position).add(new THREE.Vector3(0, CAPSULE_HEIGHT, 0));
      characterOriginalPosition.copy(children.position);
    };

    if (children.isGroup && ["Duck", "Duck001", "Duck002"].includes(children.name)) {
      ducks.instances.push(children);
    };

    //? Add the CollisionLevel as the Colliding Mesh for the Octree
    if (children.isGroup && children.name === "CollisionLevel") {
      octree.fromGraphNode(children);
    };
  });

  scene.add( gltf.scene );

  animateDuckSwimming();

}, undefined, function ( error ) {

  console.error( error );

} );


//? Add both ambient light and directional light into the scene
const light = new THREE.AmbientLight( 0x404040, 50);
light.intensity = 50;
scene.add( light );

const sun = new THREE.DirectionalLight(0xFFFFFF, 4);
//! Remember to set castShadow = true for the sun
sun.castShadow = true;
sun.target.position.set(0, 0, 15);
sun.position.set(0, 75, 50);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 150;
sun.shadow.camera.bottom = -80;
//? Set quality of shadow from light source by .mapSize property
sun.shadow.mapSize.width = 4096;
sun.shadow.mapSize.height = 4096;
//! Set his to be a value more than 0 to remove the jaggy shadow line from the camera
sun.shadow.normalBias = 0.5;
scene.add(sun);

//? Addon rewritten controls code from three.js that allows uses to interact with scene by using mouse
const controls = new OrbitControls( camera, canvas );

//* Using GSAP
const animateCharacterScaleWhenMoving = () => {
  const tl = gsap.timeline();

  const initialScale = new THREE.Vector3().copy(character.instance.scale);

  tl.to(character.instance.scale, {
    x: initialScale.x + 0.2,
    duration: 0.1,
    ease: "power1.out",
    yoyo: true,
    repeat: 1
  }, "0.05");

  tl.to(character.instance.scale, {
    y: initialScale.y + 0.15,
    duration: 0.1,
    ease: "power1.out",
    yoyo: true,
    repeat: 1
  }, "<0.05");
};

const animateChangingTime = () => {

  const tl = gsap.timeline({ onComplete : () => {
    if (MODE === "DAY") MODE = "NIGHT";
    else if (MODE === "NIGHT") MODE = "DAY";
  } });

  if (MODE === "DAY") {

    tl.to(light.color, {
      r: 0.03,
      g: 0.05,
      b: 0.13,
      duration: 2,
    });

    tl.to(light, {
      intensity: 20,
      duration: 2,
    }, "<");

    tl.to(sun, {
      intensity: 0.1,
      duration: 2,
    }, "<");

  } else if (MODE === "NIGHT") {

    tl.to(light.color, {
      r: 0.05,
      g: 0.05,
      b: 0.05,
      duration: 2,
    });

    tl.to(light, {
      intensity: 50,
      duration: 2,
    }, "<");

    tl.to(sun, {
      intensity: 4,
      duration: 2,
    }, "<");

  };

};


const animateJumping = (jumpingObjectName) => {
  pokemon.isMoving = true;
  const jumpingObject = scene.getObjectByName(jumpingObjectName);

  const initialScale = new THREE.Vector3().copy(jumpingObject.scale);
  const initialPosition = new THREE.Vector3().copy(jumpingObject.position);

  const t1 = gsap.timeline({ onComplete: () => {pokemon.isMoving = false}});

  t1.to(jumpingObject.scale, {
    x: initialScale.x * 1.3,
    duration: pokemon.moveDuration * 0.2
  });

  t1.to(jumpingObject.position, {
    y: initialPosition.y + 5,
    duration: pokemon.moveDuration * 0.7,
    ease: "power2.out"
  });

  t1.to(jumpingObject.scale, {
    x: initialScale.x,
    duration: pokemon.moveDuration * 0.3
  }, "<");

  t1.to(jumpingObject.position, {
    y: initialPosition.y,
    duration: pokemon.moveDuration * 0.7,
    ease: "power2.in"
  }, ">");

  t1.to(jumpingObject.scale, {
    y: initialScale.y * 1.4,
    duration: pokemon.moveDuration * 0.2,
    ease: "power1.out"
  }, "<0");

  t1.to(jumpingObject.scale, {
    y: initialScale.y,
    duration: pokemon.moveDuration * 0.2,
    ease: "power1.in"
  }, ">");
};

const animateDuckSwimming = () => {

  if (ducks.instances.length < 1) return;

  for (let i = 0; i < ducks.instances.length; i++) {

    const duck = ducks.instances[i];

    const initialPosition = new THREE.Vector3().copy(duck.position);

    const t1 = gsap.timeline( { onComplete: () => t1.restart() });

    t1.to(duck.position, {
      x: initialPosition.x + 5,
      duration: ducks.loopDuration * 0.25,
      ease: "power1.inOut"
    });

    t1.to(duck.position, {
      x: initialPosition.x + 5,
      z: initialPosition.z - 5,
      duration: ducks.loopDuration * 0.25,
      ease: "power1.inOut"
    });

    t1.to(duck.rotation, {
      y: Math.PI/2,
      duration: ducks.loopDuration * 0.05,
      ease: "power1",
    }, "<");

    t1.to(duck.position, {
      x: initialPosition.x,
      z: initialPosition.z - 5,
      duration: ducks.loopDuration * 0.25,
      ease: "power1.inOut"
    });

    t1.to(duck.rotation, {
      y: Math.PI,
      duration: ducks.loopDuration * 0.05,
      ease: "power1",
    }, "<");

    t1.to(duck.position, {
      x: initialPosition.x,
      z: initialPosition.z,
      duration: ducks.loopDuration * 0.25,
      ease: "power1.inOut"
    });

    t1.to(duck.rotation, {
      y: 3 * Math.PI / 2,
      duration: ducks.loopDuration * 0.05,
      ease: "power1",
    }, "<");

    t1.to(duck.rotation, {
      y: Math.PI * 2,
      duration: ducks.loopDuration * 0.05,
      ease: "power1",
    }, `<${ducks.loopDuration * 0.25}`);

  };

};

const resetCharacter = () => {

  character.instance.position.copy(characterOriginalPosition);

  characterVelocity.set(0, 0, 0);
  characterStoredVelocity.set(0, 0, 0);
  character.isAboveGround = false;

  targetRotation = 0;
  character.instance.rotation.y = targetRotation;

  characterCollider.start.copy(character.instance.position.clone().add(new THREE.Vector3(0, CAPSULE_RADIUS, 0)));
  characterCollider.end.copy(character.instance.position.clone().add(new THREE.Vector3(0, CAPSULE_HEIGHT, 0)))
};

const colliderCollision = () => {
  const result = octree.capsuleIntersect(characterCollider);

  if (result) {

    character.isAboveGround = result.normal.y > 0.85 ? false : true;

    //? If collision to ground, set velocity to 0
    if (!character.isAboveGround) {

      characterVelocity.set(0, 0, 0);
      characterStoredVelocity.set(0, 0, 0);

    };

    //? When player touch the wall
    if (result.normal.x > 0.01 || result.normal.x < -0.01) {
      
      characterVelocity.x = 0;

    };
    
    if (result.normal.z > 0.01 || result.normal.z < -0.01) {
      
      characterVelocity.z = 0;

    };

    characterCollider.translate(result.normal.clone().multiplyScalar(result.depth));

  };
};

const updateCharacter = () => {
  if (!character.instance || !character.isAboveGround) return;

  //? If character is in the air, applying gravity to collider's y velocity
  if (character.isAboveGround) characterVelocity.y -= GRAVITY * 0.005;
  if (character.instance.position.y < -20) resetCharacter();

  characterCollider.translate(characterVelocity.clone().multiplyScalar(0.04));

  if (character.isAboveGround) {
    characterVelocity.x = characterStoredVelocity.x;
    characterVelocity.z = characterStoredVelocity.z;
  };

  colliderCollision();

  character.instance.position.copy(characterCollider.start);
  character.instance.position.add(new THREE.Vector3(0, -CAPSULE_RADIUS, 0));

  //? Turning the character
  let rotationDiff =
    ((((targetRotation - character.instance.rotation.y) % (2 * Math.PI)) +
      3 * Math.PI) %
      (2 * Math.PI)) -
    Math.PI;

  let finalRotation = character.instance.rotation.y + rotationDiff;

  character.instance.rotation.y = THREE.MathUtils.lerp(character.instance.rotation.y, finalRotation, 0.2);

};


//? Listerner function
const handleWindowResize = () => {
  //? Everytime you change window size
  //? Change the camera ratio for perspective camera or redifne the corner of the camera for orthographiccamera
  sizes.width = window.innerWidth;
  sizes.height = window.innerHeight;
  aspect = sizes.width / sizes.height;
  camera.left = frustum * aspect / - 2;
  camera.right = frustum * aspect / 2;
  camera.top = frustum / 2;
  camera.bottom = frustum / - 2;
  camera.zoom = 2;
  camera.updateProjectionMatrix();

  //?Change the renderer too
  renderer.setSize(sizes.width, sizes.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
};
window.addEventListener("resize", handleWindowResize);

const handleMouseMove = (event) => {
  pointer.x = ( event.clientX / window.innerWidth ) * 2 - 1;
  pointer.y = - ( event.clientY / window.innerHeight ) * 2 + 1;
};
window.addEventListener("pointermove", handleMouseMove);

const handleMouseClick = (event) => {
  if (!hoveredOverObject) return;

  //? Animate jumping inside here
  if (!interactObjectContent.hasOwnProperty(hoveredOverObject)) {
    if (pokemon.isMoving) return;

    pokemonSound.play();
    return animateJumping(hoveredOverObject);  
  };

  const content = interactObjectContent[hoveredOverObject];
  if (!content) return;

  interactSound.play();

  popupScreenElement.classList.remove("hidden");
  popupTitleElement.textContent = content.title;
  popupDescriptionElement.textContent = content.description;
  if (content.link) {
    popupLinkContainerElement.classList.remove("hidden");
    popupLinkElement.setAttribute("href", content.link);
    popupLinkElement.textContent = content.link;
  };

};
window.addEventListener("click", handleMouseClick);

const handleInfoBoardButtonClick = () => {
  infoBoardElement.classList.remove("hidden");
  revealInfoBoardButtonElement.classList.add("hidden");
};
revealInfoBoardButtonElement.addEventListener("click", handleInfoBoardButtonClick);

const handleInfoBoardClick = () => {
  infoBoardElement.classList.add("hidden");
  revealInfoBoardButtonElement.classList.remove("hidden");
};
infoBoardElement.addEventListener("click", handleInfoBoardClick);

const handleChangeModeButtonClick = () => {
  if (MODE === "DAY") {
    changeModeButtonElement.classList.remove("day");
    changeModeButtonElement.classList.add("night");
  } else if (MODE === "NIGHT") {
    changeModeButtonElement.classList.remove("night");
    changeModeButtonElement.classList.add("day");
  };
  animateChangingTime();
};
changeModeButtonElement.addEventListener("click", handleChangeModeButtonClick);

window.addEventListener("keyup", (event) => {
  if (event.key.toLowerCase() === "shift") {
    SHIFT_HOLD = false;
  };
});

//? This function runs when character move
const stretchCharacterAndPlaySound = () => {

  animateCharacterScaleWhenMoving();

  const id1 = moveSound.play();
  moveSound.rate(Math.random() * 0.3 + (SHIFT_HOLD ? 1.5 : 0.8), id1);
  SHIFT_HOLD ? moveSound.volume(0, 0.2) : null;

};

const handleKeydown = (event) => {

  if (event.key.toLowerCase() === "r") {
    resetCharacter();
  } else if (event.key.toLowerCase() === "shift") {
    SHIFT_HOLD = true;
  } else {
    if (character.isAboveGround) return;

    switch (event.key.toLowerCase()) {
      case "w":
      case "arrowup":
        stretchCharacterAndPlaySound();

        characterVelocity.x = -MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        characterStoredVelocity.x = -MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        targetRotation = Math.PI;
        break;
      case "s":
      case "arrowdown":
        stretchCharacterAndPlaySound();

        characterVelocity.x = MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        characterStoredVelocity.x = MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        targetRotation = 0;
        break;
      case "a":
      case "arrowleft":
        stretchCharacterAndPlaySound();
      
        characterVelocity.z = MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        characterStoredVelocity.z = MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        targetRotation = -Math.PI / 2;
        break;
      case "d":
      case "arrowright":
        stretchCharacterAndPlaySound();

        characterVelocity.z = -MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        characterStoredVelocity.z = -MOVEMENT_SPEED / (SHIFT_HOLD ? 2.2 : 1);
        targetRotation = Math.PI/2;
        break;
      default: return;
    };

    characterVelocity.y = JUMP_INITIAL_SPEED * (SHIFT_HOLD ? 0.8 : 1);
    character.isAboveGround = true;

  };

};
window.addEventListener("keydown", handleKeydown);

const handlePopupExit = () => {
  popupScreenElement.classList.add("hidden");
  popupLinkContainerElement.classList.add("hidden");
};
popupExitButtonElement.addEventListener("click", handlePopupExit);

const animate = ( time ) => {

  //? Update Character
  updateCharacter();

  //? Update camera

  if (character.instance) {
    const targetCameraPosition = character.instance.position.clone();
    targetCameraPosition.x += cameraOffset.x;
    targetCameraPosition.z += cameraOffset.z;
    targetCameraPosition.y = cameraOffset.y;
    camera.position.copy(targetCameraPosition);
    camera.lookAt(targetCameraPosition.clone().add(cameraOffset.clone().multiplyScalar(-1)));
  };

  //? Raycasting start

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects( interactObjects ); // intersects now only take in Meshes when user hover over Groups that are in the interactObjects array
  if (intersects.length > 0) {
    hoveredOverObject = intersects[0].object.parent.name;
    document.body.style.cursor = "pointer";
  } else {
    hoveredOverObject = "";
    document.body.style.cursor = "default";
  };

  //? Raycasting end

  renderer.render( scene, camera );
};

renderer.setAnimationLoop( animate );