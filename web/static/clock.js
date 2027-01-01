// Browsers slow a hidden tab down to one timer a minute. A worker is not slowed.
onmessage = (event) => setTimeout(() => postMessage(event.data.id), event.data.ms);
