// Creeaza un element div care va fi cursorul personalizat.
const cursor = document.createElement("div");
cursor.id = "cursor";
cursor.setAttribute("aria-hidden", "true");
document.body.appendChild(cursor);

let hue = 0;
let animationFrame: number | null = null;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Actualizeaza pozitia cursorului folosind coordonatele mouse-ului.
document.addEventListener("mousemove", (event: MouseEvent) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
    cursor.style.visibility = "visible";
});

document.documentElement.addEventListener("mouseleave", () => {
    cursor.style.visibility = "hidden";
});

// Schimba culoarea cursorului ciclic pentru efectul curcubeu.
function animateColor() {
    hue = (hue + 1) % 360;
    cursor.style.backgroundColor = `hsl(${hue}, 100%, 50%)`;
    cursor.style.boxShadow = `0 0 15px hsl(${hue}, 100%, 50%)`;
    animationFrame = requestAnimationFrame(animateColor);
}

function updateCursorAnimation() {
    if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }
    if (!reducedMotion.matches && !document.hidden) {
        animateColor();
    }
}

reducedMotion.addEventListener("change", updateCursorAnimation);
document.addEventListener("visibilitychange", updateCursorAnimation);
updateCursorAnimation();
