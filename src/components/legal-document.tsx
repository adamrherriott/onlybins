import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { PageHeading } from "@/components/onlybins";
import { legalDocuments } from "@/lib/legal-documents";
import { legalRelease } from "@/lib/legal-release";

export function LegalDocumentPage({ document }: { document: "terms" | "privacy" }) {
  const content = legalDocuments[document];
  return (
    <article className="legal-document">
      <PageHeading title={content.title} subtitle={`OnlyBins · Version ${content.version}`} />
      {legalRelease.status === "draft" && (
        <aside className="legal-draft" aria-label="Draft document">
          <strong>Draft for review</strong>
          <p>
            This document contains details still to be confirmed. It has not been published as the
            terms or notice for new registrations.
          </p>
        </aside>
      )}
      <p className="legal-document-actions">
        <Link to={document === "terms" ? "/privacy" : "/terms"}>
          {document === "terms" ? "Privacy Notice" : "Terms of Use"}
        </Link>
        <button type="button" onClick={() => window.print()}>
          Print or save a copy
        </button>
      </p>
      {document === "privacy" && (
        <section className="legal-copy" id="map-locations" aria-labelledby="map-locations-title">
          <h2 id="map-locations-title">Privacy Notice update · Bin locations</h2>
          <p>
            <time dateTime="2026-12-13">13 December 2026</time>
          </p>
          <p>
            Anyone can see the town, country and any pin you submit once a moderator approves your
            bin. Only pin public places. You can choose <strong>Use town only</strong> before
            uploading or change the location later in <strong>My Bins</strong>. Admins can also
            correct locations. We keep the location with the upload until you change it or the
            upload is removed.
          </p>
          <p>
            When you choose a photo, your browser checks it for GPS data and suggests a pin within
            100 metres of the recorded position where possible. Check the pin before submitting. You
            can move it or remove it. Your browser removes embedded location data from the uploaded
            photo and sends the selected location separately.
          </p>
          <p>
            The upload map may start near the approximate area Cloudflare supplies from your
            internet connection. If you choose <strong>Use my location</strong> and allow access,
            your browser uses your device’s position to centre the map. Neither option places a pin
            automatically. You can move the map without granting permission.
          </p>
          <p>
            Your browser requests local map tiles from OpenStreetMap. These requests reveal your IP
            address and the area you’re viewing to the OpenStreetMap Foundation. See its{" "}
            <a href="https://osmfoundation.org/wiki/Privacy_Policy">privacy policy</a>.
          </p>
        </section>
      )}
      {document === "privacy" && (
        <section className="legal-copy" id="image-storage" aria-labelledby="image-storage-title">
          <h2 id="image-storage-title">Privacy Notice update · Image storage</h2>
          <p>
            <time dateTime="2026-12-05">5 December 2026</time>
          </p>
          <p>
            Cloudflare R2 stores and delivers bin photos, profile pictures and thumbnails in a
            bucket restricted to the European Union. Cloudflare may process information elsewhere
            when providing delivery, security or support.
          </p>
          <p>
            Supabase continues to provide authentication and the database. During the transition it
            also holds image copies so we can restore delivery if needed. When we remove a photo or
            profile picture, we remove the live copies in both services, including any thumbnail.
          </p>
          <p>
            This update supersedes the information about image storage and the Supabase Free plan
            below. Supabase retains technical logs and may retain database backups according to our
            plan and its published retention periods. We reapply completed deletion requests before
            using restored data.
          </p>
        </section>
      )}
      <div className="legal-copy">
        {content.blocks.map((block, index) => {
          if (block.type === "heading")
            return (
              <Fragment key={index}>
                {document === "terms" && block.text === "8 Moderation and account restrictions" && (
                  <>
                    {/* A personal offer, supplementary to the versioned account agreement. */}
                    <h2>A small reward for reading the small print</h2>
                    <p>
                      The first person to ask Adam for a beer and tell him it’s because they read
                      the OnlyBins Terms of Use gets one beer, or an alcohol-free alternative, on
                      him next time their paths cross. One drink, one person, once. Screenshotting
                      this and sending it to all your mates won’t increase the drinks budget.
                    </p>
                  </>
                )}
                <h2>{block.text}</h2>
              </Fragment>
            );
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
      {document === "privacy" && (
        <section className="legal-copy" id="communications" aria-labelledby="communications-title">
          <h2 id="communications-title">Privacy Notice supplement · Communication preferences</h2>
          <p>
            With your consent, OnlyBins sends occasional push notifications about new bins to rate
            and changes to the app. To deliver them, we store your account ID, the time your
            subscription was saved, and the device’s push address and encryption keys. Your browser
            or operating system’s push service receives the address and encrypted notification. You
            can turn push off for that device in My OnlyBins or block it in your device settings.
          </p>
          <p>
            We delete subscriptions when you turn them off in OnlyBins, when a push service tells us
            they have expired, or when we delete the associated account.
          </p>
          <p>
            Subscribed administrators also receive alerts for confirmed sign-ups and new submissions
            awaiting moderation. These alerts contain no account details or bin photos. We keep send
            messages and delivery outcomes for up to seven days to check delivery and diagnose
            errors.
          </p>
          <p>
            You can separately choose to receive possible future email updates about OnlyBins, new
            features and bins to rate. We record your choice, when it changed and the wording shown.
            You can change your choice in My OnlyBins. This preference is kept until the account is
            deleted. OnlyBins currently sends essential account emails only.
          </p>
        </section>
      )}
      <p className="legal-contact">
        Questions? <a href="mailto:support@onlybins.app">Contact support@onlybins.app</a>.
      </p>
    </article>
  );
}
