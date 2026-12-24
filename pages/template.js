import React, {useEffect} from "react";

function componentDidMount() {
    // Get index container
    const index = document.querySelector('.headers-overview-elements');

    // Find all headers
    const container = document.querySelector('.container-page');
    const headers = container.querySelectorAll('h2');
    for (const header of headers) {
        const listItem = document.createElement('li');
        const anchor = document.createElement('a');
        anchor.textContent = header.innerText;
        anchor.setAttribute('href', '#' + header.id);
        anchor.setAttribute('class', 'headers-overview-element');
        listItem.appendChild(anchor);
        index.appendChild(listItem);
    }

    // Only show overview node if we have at least one header
    if (headers.length > 0) {
        index.parentNode.style.display = 'block';
    }

    // A single marker for the whole list, so it can slide between entries
    const indicator = document.createElement('li');
    indicator.setAttribute('class', 'headers-overview-indicator');
    indicator.setAttribute('aria-hidden', 'true');
    index.prepend(indicator);

    // Show headers as active based on scroll status
    window.addEventListener('load', updateIndex);
    window.addEventListener('scroll', updateIndex);
    window.addEventListener('resize', updateIndex);
    updateIndex();
    function updateIndex(){
        // Unselect all other entries
        const entries = index.querySelectorAll('a.headers-overview-element');
        for (let i = 0; i < entries.length; i++) {
            entries[i].classList.remove('headers-overview-element-active');
        }

        // Select the hovered entry
        const header = getActiveHeader();
        const match = header && index.querySelector('a[href="#' + header.id + '"]');
        if (match) {
            match.classList.add('headers-overview-element-active');
        }
        moveIndicator(match);
    }
    function moveIndicator(anchor) {
        if (!anchor) {
            indicator.classList.remove('headers-overview-indicator-visible');
            return;
        }
        const padding = parseFloat(getComputedStyle(anchor).paddingTop);
        const rect = anchor.getBoundingClientRect();
        // Appear in place instead of sliding in from the top
        const firstShow = !indicator.classList.contains('headers-overview-indicator-visible');
        if (firstShow) {
            indicator.style.transition = 'none';
        }
        indicator.style.transform = `translateY(${rect.top - index.getBoundingClientRect().top + padding}px)`;
        indicator.style.height = `${rect.height - 2 * padding}px`;
        if (firstShow) {
            void indicator.offsetHeight;
            indicator.style.transition = '';
        }
        indicator.classList.add('headers-overview-indicator-visible');
    }
    // Get the first header section that is visible
    function getActiveHeader() {
        // The last headers may never reach the top, so select the last one once scrolled to the bottom
        const scrolledToBottom = window.scrollY > 0 &&
            window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        if (scrolledToBottom) {
            return [...headers].reverse().find(header => header.id);
        }
        let lastHiddenHeader;
        for (const header of headers) {
            if (header.id) {
                if (header.getBoundingClientRect().top <= 70) { // Offset to account for fixed header
                    lastHiddenHeader = header;
                } else {
                    return lastHiddenHeader;
                }
            }
        }
        return lastHiddenHeader;
    }

    return () => {
        window.removeEventListener('load', updateIndex);
        window.removeEventListener('scroll', updateIndex);
        window.removeEventListener('resize', updateIndex);
    };
}

export default function Template({ children }) {
    useEffect(() => componentDidMount(), []);
    return (
        <div className="container-page">
            {children}
        </div>
    )
}
