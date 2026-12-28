// Facts for search engines, which read them from the page. "<" is escaped so a
// home's description can't close the script tag.
const JsonLd: React.FC<{ data: object }> = ({ data }) => (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
);

export default JsonLd;
