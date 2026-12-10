const galleryMediaUrl = document.getElementById("carousel-image")?.dataset.mediaUrl;
if (!galleryMediaUrl) {
    throw new Error("Lipseste URL-ul imaginilor pentru galerie.");
}
// URL-ul pentru imagini este generat in template cu tag-ul static Django.
const images: string[] = [
    `${galleryMediaUrl}UVT.jpg`,
    `${galleryMediaUrl}UBB.jpg`,
    `${galleryMediaUrl}UPB.jpeg`,
    `${galleryMediaUrl}UPT.jpg`
];
const descriptions: string[] = [
    "Universitatea de Vest din Timișoara (UVT)",
    "Universitatea Babeș-Bolyai (UBB)",
    "Universitatea Politehnica din București (UPB)",
    "Universitatea Politehnica Timișoara (UPT)"
];

const mainImage = document.getElementById("carousel-image") as HTMLImageElement | null;
const imageStatus = document.getElementById("carousel-status");
const imageCaption = document.getElementById("carousel-caption");
const previousButton = document.getElementById("carousel-previous");
const nextButton = document.getElementById("carousel-next");
const pauseButton = document.getElementById("carousel-pause");

if (!mainImage || !imageStatus || !imageCaption || !previousButton || !nextButton || !pauseButton) {
    throw new Error("Lipsesc elementele necesare caruselului din galerie.");
}

let currentIndex = 0;
let intervalId: number | null = null;
const galleryReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let paused = galleryReducedMotion.matches;
let imageAnimation: Animation | null = null;

// Pasul 12: animeaza fotografia la incarcare folosind TypeScript.
mainImage.addEventListener("load", () => {
    if (imageAnimation !== null) {
        imageAnimation.cancel();
    }
    if (!galleryReducedMotion.matches) {
        imageAnimation = mainImage!.animate([
            { opacity: 0, transform: "translateX(24px)" },
            { opacity: 1, transform: "translateX(0)" }
        ], {
            duration: 500,
            easing: "ease-out"
        });
    }
});

function showImage(index: number) {
    currentIndex = (index + images.length) % images.length;
    mainImage!.src = images[currentIndex]!;
    mainImage!.alt = descriptions[currentIndex]!;
    imageCaption!.textContent = descriptions[currentIndex]!;
    imageStatus!.textContent = `Imaginea ${currentIndex + 1} din ${images.length}`;
}

function showNextImage() {
    showImage(currentIndex + 1);
}

// Slider automat la 3 secunde, cu posibilitatea de a opri animatia.
function updateSlideshow() {
    if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
    }
    if (!paused && !document.hidden) {
        intervalId = window.setInterval(showNextImage, 3000);
    }
    pauseButton!.textContent = paused ? "Pornește" : "Pauză";
}

previousButton.addEventListener("click", () => {
    showImage(currentIndex - 1);
    updateSlideshow();
});
nextButton.addEventListener("click", () => {
    showNextImage();
    updateSlideshow();
});
pauseButton.addEventListener("click", () => {
    paused = !paused;
    updateSlideshow();
});
galleryReducedMotion.addEventListener("change", () => {
    if (imageAnimation !== null) {
        imageAnimation.cancel();
    }
    paused = galleryReducedMotion.matches;
    updateSlideshow();
});
document.addEventListener("visibilitychange", updateSlideshow);

showImage(currentIndex);
updateSlideshow();
