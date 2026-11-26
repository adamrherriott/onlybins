import { PageHeading } from "@/components/onlybins";
import { legalDocuments } from "@/lib/legal-documents";
import { legalRelease } from "@/lib/legal-release";

export function LegalDocumentPage({
  document,
}: {
  document: "terms" | "privacy";
}) {
  const content = legalDocuments[document];
  return (
    <article className="legal-document">
      <PageHeading
        title={content.title}
        subtitle={`OnlyBins · Version ${content.version}`}
      />
      {legalRelease.status === "draft" && (
        <aside className="legal-draft" aria-label="Draft document">
          <strong>Draft for review</strong>
          <p>
            This document contains details still to be confirmed. It has not
            been published as the terms or notice for new registrations.
          </p>
        </aside>
      )}
      <p className="legal-document-actions">
        <a href={document === "terms" ? "/privacy" : "/terms"}>
          {document === "terms" ? "Privacy Notice" : "Terms of Use"}
        </a>
        <button type="button" onClick={() => window.print()}>
          Print or save a copy
        </button>
      </p>
      <div className="legal-copy">
        {content.blocks.map((block, index) => {
          if (block.type === "heading")
            return <h2 key={index}>{block.text}</h2>;
          if (block.type === "bullet")
            return (
              <ul key={index}>
                <li>{block.text}</li>
              </ul>
            );
          if (block.type === "table")
            return (
              <div
                key={index}
                className="legal-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Purposes and lawful bases"
              >
                <table>
                  <thead>
                    <tr>
                      {block.rows[0]?.map((cell, cellIndex) => (
                        <th key={cellIndex} scope="col">
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.slice(1).map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          return <p key={index}>{block.text}</p>;
        })}
      </div>
      <p className="legal-contact">
        Questions?{" "}
        <a href="mailto:support@onlybins.app">Contact support@onlybins.app</a>.
      </p>
    </article>
  );
}
