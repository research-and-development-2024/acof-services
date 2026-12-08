/*
 * Reviews loaded <img> elements with nonzero displayed dimensions.
 * Shows displayed size, the 2× target, intrinsic size, and file size.
 * Allows 20% flexibility around the 2× target:
 * - Below 80% in either dimension: consider a higher-resolution source.
 * - Above 120% in either dimension: consider reducing.
 * - Otherwise: within target range.
 *
 * To run:
 * 1. Open the webpage and set the desired viewport width in browser DevTools.
 * 2. Scroll through the page so all images load.
 * 3. Paste this script into the DevTools Console and press Enter.
 *
 * SVGs and CSS background images are excluded.
 * File-size checks reuse cached files when available; otherwise they fetch them.
 * Cross-origin restrictions may prevent some file sizes from being read.
 * Review other breakpoints before resizing, and preserve the aspect ratio.
 * Enlarging an existing file does not recover missing photographic detail.
 */

(async () => {
    function formatFileSize(bytes) {
        if (bytes < 1000) return `${bytes} B`;
        if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} KB`;
        return `${(bytes / 1_000_000).toFixed(2)} MB`;
    }

    const tolerance = 0.2;

    const images = [...document.images].filter(img => {
        const source = img.currentSrc || img.src;
        const { width, height } = img.getBoundingClientRect();

        return width > 0 &&
               height > 0 &&
               img.naturalWidth > 0 &&
               !/\.svg(?:[?#]|$)/i.test(source);
    });

    const results = await Promise.all(images.map(async img => {
        const source = img.currentSrc || img.src;
        const { width, height } = img.getBoundingClientRect();

        // Use unrounded targets for comparisons; round only for display.
        const targetWidth = width * 2;
        const targetHeight = height * 2;

        const oversized =
            img.naturalWidth > targetWidth * (1 + tolerance) ||
            img.naturalHeight > targetHeight * (1 + tolerance);

        const undersized =
            img.naturalWidth < targetWidth * (1 - tolerance) ||
            img.naturalHeight < targetHeight * (1 - tolerance);

        let review = "Within target range";

        if (oversized && undersized) {
            review = "Check aspect ratio or cropping";
        } else if (undersized) {
            review = "Consider a higher-resolution source";
        } else if (oversized) {
            review = "Consider reducing";
        }

        let fileSize = "Unavailable";

        try {
            const response = await fetch(source, { cache: "force-cache" });

            if (response.ok) {
                const blob = await response.blob();
                fileSize = formatFileSize(blob.size);
            }
        } catch {
            // Continue if the browser cannot access the image file.
        }

        return {
            image: new URL(source, document.baseURI).pathname.split("/").pop(),
            displayed: `${Math.round(width)} × ${Math.round(height)}`,
            "2× display": `${Math.ceil(targetWidth)} × ${Math.ceil(targetHeight)}`,
            intrinsic: `${img.naturalWidth} × ${img.naturalHeight}`,
            "file size": fileSize,
            review
        };
    }));

    console.table(results);
})();