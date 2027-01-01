/**
 * Structured data in the server-rendered HTML (Requirement 22.1, 22.6). `<` is escaped so
 * admin-entered text can never close the script tag. This is a data block, not executed code.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
