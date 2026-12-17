// WhatsApp's glyph as a plain line drawing in the text colour (a round speech bubble with its tail, a handset inside), drawn
// like InstagramIcon so the two sit together; Contact page, before the chat number (client, 2026-12-17). It shares the
// `ig-ico` class for its size and the link's row layout.
export default function WhatsAppIcon() {
  return (
    <svg className="ig-ico wa-ico" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M3.6 20.4 4.8 16.3A8.6 8.6 0 1 1 8 19.3Z" />
      <path d="M9.1 7.6c.3-.1.6 0 .7.3l.8 1.7c.1.3 0 .6-.2.8l-.7.6c.6 1.3 1.6 2.3 2.9 2.9l.6-.7c.2-.2.5-.3.8-.2l1.7.8c.3.1.4.4.3.7-.3 1.1-1.3 1.8-2.4 1.6-3.1-.6-5.6-3.1-6.2-6.2-.2-1.1.5-2.1 1.7-2.3Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
