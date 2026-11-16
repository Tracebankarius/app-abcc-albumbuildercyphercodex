export type ShareTarget = { label: string; href: string };

export function getWebShareTargets(input: { url: string; title: string; text: string; imageUrl?: string | null }): ShareTarget[] {
  const url = encodeURIComponent(input.url);
  const title = encodeURIComponent(input.title);
  const text = encodeURIComponent(input.text);
  const image = encodeURIComponent(input.imageUrl ?? input.url);
  return [
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { label: "X", href: `https://x.com/intent/post?text=${text}&url=${url}` },
    { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${url}` },
    { label: "Reddit", href: `https://www.reddit.com/submit?url=${url}&title=${title}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}` },
    { label: "Pinterest", href: `https://www.pinterest.com/pin/create/button/?url=${url}&description=${text}&media=${image}` },
    { label: "Email", href: `mailto:?subject=${title}&body=${text}%0A%0A${url}` },
  ];
}
