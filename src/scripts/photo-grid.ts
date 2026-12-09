import GLightbox from 'glightbox';

const GAP = 8; // gap in pixels (reduced from 16 to 8)

// Store user preference for mobile column count
let userMobileColumnPreference: number | null = null;

export async function setupGallery() {
	if (typeof document === 'undefined') return;

	const container = document.getElementById('photo-grid');
	if (!container) {
		console.error('Photo grid container not found.');
		return;
	}

	const imageLinks = Array.from(container.querySelectorAll('.photo-item')) as HTMLElement[];

	if (imageLinks.length === 0) {
		console.warn('No images found inside the photo grid.');
		return;
	}

	// Setup progressive image loading
	setupProgressiveImageLoading();

	// Get column count from data attribute (max columns)
	const maxColumns = parseInt(container.getAttribute('data-columns') || '4');

	// Setup column toggle buttons BEFORE applying layout (to set userMobileColumnPreference)
	setupColumnToggle(container, imageLinks, maxColumns);

	// Apply masonry layout immediately using the known image dimensions
	// (data-width/data-height) instead of waiting for every image to
	// actually finish downloading. Waiting on the network here was
	// defeating native lazy-loading: every tile sat at 0 height until
	// all images loaded, so the browser treated them all as "in view"
	// and fetched the whole gallery at once.
	applyMasonryLayout(container, imageLinks, maxColumns);

	// Initialize GLightbox with preload settings
	GLightbox({
		selector: '.glightbox',
		openEffect: 'zoom',
		closeEffect: 'fade',
		closeOnOutsideClick: true,
		preload: true, // Preload next/prev images
		loop: true,
		zoomable: false, // Disable zoom to prevent conflicts with touch gestures
		draggable: false, // Disable drag to prevent background movement issues on mobile
		touchNavigation: true, // Enable swipe navigation on mobile
		keyboardNavigation: true, // Enable keyboard navigation
	});
}

function setupProgressiveImageLoading() {
	// Add 'loaded' class to images when they finish loading
	const progressiveImages = document.querySelectorAll('.progressive-image');
	progressiveImages.forEach((img) => {
		if (img instanceof HTMLImageElement) {
			if (img.complete) {
				img.classList.add('loaded');
			} else {
				img.addEventListener('load', () => {
					img.classList.add('loaded');
				});
			}
		}
	});
}

function setupColumnToggle(container: HTMLElement, imageLinks: HTMLElement[], maxColumns: number) {
	const col1Btn = document.getElementById('col-1-btn');
	const col2Btn = document.getElementById('col-2-btn');

	if (!col1Btn || !col2Btn) return;

	// Load saved preference from localStorage, default to 1 column
	const savedPreference = localStorage.getItem('mobile-column-preference');
	if (savedPreference) {
		userMobileColumnPreference = parseInt(savedPreference);
	} else {
		// Set default to 1 column if no preference saved
		userMobileColumnPreference = 1;
		localStorage.setItem('mobile-column-preference', '1');
	}

	// Update button state immediately before layout
	updateActiveButton(userMobileColumnPreference === 1 ? col1Btn : col2Btn);

	col1Btn.addEventListener('click', () => {
		userMobileColumnPreference = 1;
		localStorage.setItem('mobile-column-preference', '1');
		updateActiveButton(col1Btn);
		applyMasonryLayout(container, imageLinks, maxColumns);
	});

	col2Btn.addEventListener('click', () => {
		userMobileColumnPreference = 2;
		localStorage.setItem('mobile-column-preference', '2');
		updateActiveButton(col2Btn);
		applyMasonryLayout(container, imageLinks, maxColumns);
	});
}

function updateActiveButton(activeBtn: HTMLElement) {
	document.querySelectorAll('.column-toggle-btn').forEach(btn => {
		btn.classList.remove('active');
	});
	activeBtn.classList.add('active');
}

function applyMasonryLayout(container: HTMLElement, imageLinks: HTMLElement[], maxColumns: number) {
	const containerWidth = container.clientWidth;

	// Responsive column count based on screen width
	let columnCount = maxColumns;
	if (containerWidth < 640) {
		// Use user preference on mobile, default to 1 for better initial loading
		columnCount = userMobileColumnPreference !== null ? userMobileColumnPreference : 1;
	} else if (containerWidth < 768) {
		columnCount = 2; // tablet
	} else if (containerWidth < 1024) {
		columnCount = Math.min(3, maxColumns); // small desktop
	}

	const columnWidth = (containerWidth - GAP * (columnCount - 1)) / columnCount;
	const columnHeights = new Array(columnCount).fill(0);

	imageLinks.forEach((el, index) => {
		// Dimensions are known at build time (data-width/data-height), so
		// layout doesn't need to wait for the actual image bytes to arrive.
		const width = parseFloat(el.dataset.width || '0');
		const height = parseFloat(el.dataset.height || '0');
		if (!width || !height) return;

		// Place images left to right, then down (maintains gallery.yaml order)
		const columnIndex = index % columnCount;

		// Calculate image height based on aspect ratio
		const aspectRatio = height / width;
		const imageHeight = columnWidth * aspectRatio;

		// Position the element
		el.style.position = 'absolute';
		el.style.left = `${columnIndex * (columnWidth + GAP)}px`;
		el.style.top = `${columnHeights[columnIndex]}px`;
		el.style.width = `${columnWidth}px`;
		el.style.height = `${imageHeight}px`;

		// Update column height
		columnHeights[columnIndex] += imageHeight + GAP;
	});

	// Set container height to tallest column
	container.style.position = 'relative';
	container.style.height = `${Math.max(...columnHeights)}px`;
}

// Run setupGallery once the page is loaded
if (typeof window !== 'undefined') {
	const debouncedSetup = debounce(setupGallery, 250);

	document.addEventListener('DOMContentLoaded', setupGallery);
	window.addEventListener('resize', debouncedSetup);
}

// Debounce helper
function debounce<T extends (...args: unknown[]) => unknown>(func: T, wait: number) {
	let timeout: ReturnType<typeof setTimeout>;
	return function executedFunction(...args: Parameters<T>) {
		const later = () => {
			clearTimeout(timeout);
			func(...args);
		};
		clearTimeout(timeout);
		timeout = setTimeout(later, wait);
	};
}
