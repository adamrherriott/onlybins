// Proposed launch wording updated on 26 November 2026.
// This is an unpublished review copy. Complete the companion review checks first.
export type LegalBlock =
  | { type: "heading" | "paragraph" | "bullet"; text: string }
  | { type: "table"; rows: string[][] };
export type LegalDocument = {
  title: string;
  version: string;
  blocks: LegalBlock[];
};
export const legalDocuments: Record<"terms" | "privacy", LegalDocument> = {
  terms: {
    title: "Terms of Use",
    version: "1.2-draft",
    blocks: [
      {
        type: "paragraph",
        text: "Draft for review | Version 1.2 | Updated 26 November 2026",
      },
      {
        type: "paragraph",
        text: "Effective date: [PUBLICATION DATE]",
      },
      {
        type: "paragraph",
        text: "OnlyBins is a place to share bin photos, discover other people's finds and vote for your favourites. These terms explain the rules for your account, what happens to your uploads and what you can expect from us.",
      },
      {
        type: "heading",
        text: "1 Who runs OnlyBins",
      },
      {
        type: "paragraph",
        text: 'OnlyBins is operated by Adam Herriott as an individual in the United Kingdom. In these terms, "OnlyBins", "we", "us" and "our" mean Adam Herriott operating OnlyBins.',
      },
      {
        type: "paragraph",
        text: "Contact support@onlybins.app about your account, these terms, content reports, deletion requests or complaints. For general enquiries and partnerships, use hello@onlybins.app.",
      },
      {
        type: "heading",
        text: "2 Your account",
      },
      {
        type: "paragraph",
        text: "OnlyBins is intended for people aged 18 and over. You must be at least 18 years old to create or use an account. When registering, you must confirm that you are 18 or over and actively agree to these terms. You can read and save them before deciding whether to sign up.",
      },
      {
        type: "paragraph",
        text: "Approved uploads and associated information can be public and shared outside OnlyBins. You can use a username instead of your real name, and a photograph of your face is optional. Do not include your home address or private contact details in public content.",
      },
      {
        type: "paragraph",
        text: "Use an email address you control and a username that does not impersonate someone else or break the content rules below. Keep your login details secure and contact us if you believe someone has accessed your account without permission. You are responsible for your own use of your account; this does not make you responsible for a security failure caused by us.",
      },
      {
        type: "paragraph",
        text: "Do not create accounts to manipulate voting, evade a suspension or mislead other users.",
      },
      {
        type: "paragraph",
        text: "Existing beta users will be asked to agree to the final launch Terms and confirm they are 18 or over before they can upload or vote after rollout. We record the date of that agreement, not an assumed agreement during earlier testing.",
      },
      {
        type: "heading",
        text: "3 Free access and optional support",
      },
      {
        type: "paragraph",
        text: "OnlyBins is free to use. There is no charge to register, upload bins, vote or appear on the leaderboards.",
      },
      {
        type: "paragraph",
        text: "Any contribution through our linked Ko-fi page is entirely optional support. No goods, services, membership, rewards or other benefits are supplied in return. Ko-fi uses PayPal for these contributions. Supporting OnlyBins does not buy votes, a higher ranking, faster moderation or preferential treatment. The applicable Ko-fi and PayPal terms apply, alongside any legal rights you have.",
      },
      {
        type: "paragraph",
        text: "Your internet or mobile provider may charge you for data used to access OnlyBins.",
      },
      {
        type: "heading",
        text: "4 Photos and other uploads",
      },
      {
        type: "paragraph",
        text: "Only upload photos you took yourself or have permission to use and share in the ways described in these terms. The same rule applies to captions, usernames and profile pictures. You keep any copyright you own in your content.",
      },
      {
        type: "paragraph",
        text: "Your bin photos should show bins, recycling points, bin stores, bin vehicles or related waste and recycling infrastructure. Captions can be funny, but must follow the rules in section 6. Owning a photograph does not give you permission to ignore another person's privacy or a venue's photography rules.",
      },
      {
        type: "paragraph",
        text: "Take photos safely and lawfully. Do not trespass, enter restricted areas, interfere with collections, handle dangerous waste or put yourself or others at risk for a photo. A location shown on OnlyBins does not give you a right to enter that location.",
      },
      {
        type: "paragraph",
        text: "Before uploading a bin photo, crop or blur identifiable people, vehicle number plates, address labels and other personal information. Do not upload bin photos showing identifiable children. You may use a photo of yourself as your profile picture if you choose.",
      },
      {
        type: "paragraph",
        text: "Use a general location, such as a town, venue or public landmark. Do not disclose someone's private home address, precise home coordinates or sensitive location without their permission.",
      },
      {
        type: "heading",
        text: "5 How your content is used and shared",
      },
      {
        type: "paragraph",
        text: "By uploading content, you give us a non-exclusive, worldwide, royalty-free licence to store, copy, resize, compress, format and display it as needed to operate OnlyBins. This includes displaying approved uploads, captions, usernames and submitted locations, creating shareable bin cards, and enabling users to share those cards and links using the app's sharing features. Service providers may process your content on our behalf for these purposes.",
      },
      {
        type: "paragraph",
        text: 'By uploading under these Terms, you also give us a non-exclusive, worldwide, royalty-free licence to copy, format and feature your approved bin photos, titles, captions, submitted locations and username in OnlyBins\' own social-media highlights promoting the app, including "Bin of the Week" and community round-ups on our LinkedIn and Instagram accounts. This licence is limited to those public highlights. We do not use your account email, private records or profile photograph for those features.',
      },
      {
        type: "paragraph",
        text: "You can ask us not to feature a particular bin or your uploads by emailing support@onlybins.app. You can continue using OnlyBins if you make that request. We will stop selecting the affected content for our promotional posts and remove our own existing features containing it as soon as reasonably practicable, allowing for the platform's processing. We keep the minimum preference and post-reference information needed to honour the request.",
      },
      {
        type: "paragraph",
        text: "The social-feature licence does not cover calendars, merchandise, paid advertising, selling photographs or licensing them for unrelated uses. Any such proposal needs a separate agreement before the content is used. Uploading under these Terms does not sign you up for promotional emails. The separate Privacy Notice explains the lawful basis for handling personal information; this content licence is not blanket data-protection consent.",
      },
      {
        type: "paragraph",
        text: "This licence does not transfer ownership of your photographs to us. It does not allow us to sell your photographs, license them for unrelated uses or use them in paid advertising without your separate permission.",
      },
      {
        type: "paragraph",
        text: "Approved bin uploads and their associated username, caption and location are intended to be public. Your chosen profile picture, leaderboard position and activity totals may also be visible to other people. Public content may be viewed outside the app or included in cards shared to other services. Do not upload anything you want to keep private. Your account email address is not part of your public profile or bin card.",
      },
      {
        type: "paragraph",
        text: "You can ask us to remove your content using the contact details in section 1. The licence for public display and promotion ends when your upload is removed or your account is closed. We remove the content from OnlyBins and take down the corresponding copies we posted on our own social accounts, allowing for the platforms' processing. Restricted backup copies or a specific legally required record are handled only as explained in the Privacy Notice and cannot be used for continued public display or promotion. Your data protection rights still apply.",
      },
      {
        type: "paragraph",
        text: "We cannot recall copies that other people have already downloaded or shared independently. Other users may use the app's sharing features, but receiving or viewing an image does not give them unrestricted permission to reuse it elsewhere.",
      },
      {
        type: "paragraph",
        text: "When you actively agree to these Terms, this social-feature licence covers future use of approved bin uploads you already have on OnlyBins and those you later submit. It does not authorise an earlier use. The rollout check for existing users will draw attention to this new permission.",
      },
      {
        type: "heading",
        text: "6 Content and behaviour rules",
      },
      {
        type: "paragraph",
        text: "Do not upload, publish or use OnlyBins to share:",
      },
      {
        type: "bullet",
        text: "Illegal content, material supporting terrorism, child sexual abuse or exploitation, or content encouraging serious violence, suicide or self-harm.",
      },
      {
        type: "bullet",
        text: "Pornography, sexual content, graphic violence or content promoting hatred, abuse, discrimination or harassment.",
      },
      {
        type: "bullet",
        text: "Threats, bullying, impersonation, scams, spam or malicious links.",
      },
      {
        type: "bullet",
        text: "Someone else's private or confidential information, or content that infringes copyright or other rights.",
      },
      {
        type: "bullet",
        text: "False factual allegations that could harm a person's or organisation's reputation, or content intended to target or humiliate an identifiable person.",
      },
      {
        type: "paragraph",
        text: "Rate the bins and keep the humour friendly. Do not use photos, captions or usernames to target people.",
      },
      {
        type: "paragraph",
        text: "Do not interfere with the app, attempt unauthorised access, exploit security weaknesses, upload malicious files or use automated tools to scrape content or manipulate accounts or votes. Contact us privately if you discover a security problem.",
      },
      {
        type: "heading",
        text: "7 Voting and leaderboards",
      },
      {
        type: "paragraph",
        text: "Vote using the options provided in the app. You may vote for your own bins where the app allows it. Do not use bots, fake accounts, purchased votes or coordinated deceptive activity to influence results.",
      },
      {
        type: "paragraph",
        text: "Leaderboards and scores are for fun. They are based on recorded activity and the period selected. They may change as votes are received, errors are corrected or content or invalid activity is removed. We will apply the published scoring rules consistently and explain material changes to them.",
      },
      {
        type: "paragraph",
        text: "Rankings do not carry a cash value, prize or entitlement unless we publish separate rules for a specific promotion. Photos and rankings are not professional advice about recycling, safety, accessibility or compliance; check local instructions for those matters.",
      },
      {
        type: "heading",
        text: "8 Moderation and account restrictions",
      },
      {
        type: "paragraph",
        text: "Bin uploads are reviewed before publication. A pending upload is not an approved public listing. Approval does not guarantee that every detail is accurate or that an upload will remain available permanently.",
      },
      {
        type: "paragraph",
        text: "We may reject, restrict or remove content that breaks these terms, infringes someone's rights, presents a credible safety or security risk, or must be removed to comply with law. We will review reports and take prompt action when we become aware of illegal content.",
      },
      {
        type: "paragraph",
        text: "We may warn you or temporarily restrict your account for a breach. Serious breaches, repeated breaches after a warning, fraud, deliberate manipulation or a continuing safety or security risk may lead to suspension or closure. We will consider the seriousness and circumstances and act proportionately.",
      },
      {
        type: "paragraph",
        text: "If we have reasonable grounds to believe an account belongs to someone under 18, we may restrict the account while we check and close it if the age requirement is not met. You can contact support@onlybins.app to correct an age mistake or request deletion. Anyone can contact us about a safety or privacy concern, regardless of age.",
      },
      {
        type: "paragraph",
        text: "Where it is safe and lawful, we will explain the reason and how to ask for a review. We may act without advance warning where necessary to address an urgent risk, suspected account compromise or a legal requirement. We will reconsider a decision if you provide information showing it was mistaken.",
      },
      {
        type: "paragraph",
        text: "If moderation rejects an upload, we hide it and start deleting its photo and upload record immediately. If a technical problem interrupts deletion, the upload remains hidden while we investigate and retry. A limited private report or decision note may remain while the case is open and for 30 days after it is resolved, as described in the Privacy Notice. Please include an explanation when asking us to review a rejection; we do not keep a rejected photo as an appeal archive.",
      },
      {
        type: "heading",
        text: "9 Reports and complaints",
      },
      {
        type: "paragraph",
        text: "Anyone can report content or make a complaint by emailing support@onlybins.app. You do not need an account. This includes reports of illegal content, privacy or copyright concerns, account restrictions, a moderation decision or how we have handled a safety concern.",
      },
      {
        type: "paragraph",
        text: "Include the bin link or username where possible, an explanation of the concern and an email address for a reply. For a copyright report, explain which work you own or represent. Do not forward illegal images; identify where they appear instead.",
      },
      {
        type: "paragraph",
        text: "We will assess the report, prioritise urgent safety concerns and investigate the relevant information. We may ask for clarification, remove or restrict content while investigating, correct a mistake or explain why no action is appropriate. Where it is lawful and safe, we will tell you the outcome and reasons. We will keep you informed if a response is delayed.",
      },
      {
        type: "paragraph",
        text: "If you disagree with an outcome, reply explaining why and provide any further information. We will review the decision again, considering that information. This process does not restrict your right to take legal action. If we remove your content or suspend your account in breach of these terms, you may have a right to bring a claim for breach of contract.",
      },
      {
        type: "heading",
        text: "10 Privacy and leaving OnlyBins",
      },
      {
        type: "paragraph",
        text: "Our separate Privacy Notice explains how we use personal information, our lawful bases, retention and your rights. The limited social-feature licence in section 5 is part of these Terms; it does not mean that agreeing to these Terms is consent to every use of personal information. We do not send promotional emails at launch. If we later introduce an optional use that requires consent, we will request that consent separately.",
      },
      {
        type: "paragraph",
        text: "You may stop using OnlyBins at any time. To request account deletion or removal of an upload, email support@onlybins.app from the address associated with your account. If you cannot access that address, contact us so we can arrange another reasonable way to verify the request.",
      },
      {
        type: "paragraph",
        text: "When we complete an account-closure request, we delete the account and its personal information from our live app, including the profile, avatar, uploaded bin photos and voting history. We also remove account-linked personal records and our own corresponding social features. Routine resolved support and moderation records are deleted after 30 days, or sooner as part of account closure. Restricted provider backups expire under their verified schedules; any specific record that must be kept by law is limited to that duty and explained to you. Leaving OnlyBins does not waive your legal rights or cancel a complaint.",
      },
      {
        type: "heading",
        text: "11 Availability and our responsibilities",
      },
      {
        type: "paragraph",
        text: "We will provide OnlyBins with reasonable care and skill. Maintenance, faults or events outside our reasonable control may interrupt access. We will take reasonable steps to resolve problems and, where practical, give notice of planned interruptions or substantial changes to the service.",
      },
      {
        type: "paragraph",
        text: "If we need to close the service, we will give reasonable advance notice where possible so you can save content you wish to keep. We may need to act more quickly for an urgent legal or security reason.",
      },
      {
        type: "paragraph",
        text: "We are responsible for loss or damage that is a reasonably foreseeable result of our breach of these terms or our failure to use reasonable care and skill. We are not responsible for loss that was not reasonably foreseeable. Keep your own copy of any photographs you want to preserve.",
      },
      {
        type: "paragraph",
        text: "Nothing in these terms excludes or limits responsibility for death or personal injury caused by negligence, fraud or fraudulent misrepresentation, or any other responsibility that cannot lawfully be excluded or limited. These terms do not remove your statutory rights.",
      },
      {
        type: "heading",
        text: "12 Changes to these terms",
      },
      {
        type: "paragraph",
        text: "We may update these terms to reflect changes in law, security needs or the way OnlyBins operates, or to make them clearer. We will publish the version and effective date and keep the previous wording available.",
      },
      {
        type: "paragraph",
        text: "For a material change, we will explain the change and give reasonable advance notice through the app or email, and ask you to agree before it applies to your ongoing account use. Necessary legal or urgent security changes may take effect sooner; we will explain them as soon as reasonably practicable.",
      },
      {
        type: "paragraph",
        text: "Changes do not authorise earlier uses or change rights that accrued before them. Any new permission over existing content must be clearly explained and actively agreed. If you do not agree to a material change, you can stop using the service and request account and content removal.",
      },
      {
        type: "heading",
        text: "13 Law and disputes",
      },
      {
        type: "paragraph",
        text: "These terms are governed by the law of England and Wales. If you are a consumer living elsewhere, you keep any mandatory rights and protections available under the law where you live. You may bring proceedings in the courts where you live where the law allows, as well as in the courts of England and Wales.",
      },
      {
        type: "paragraph",
        text: "If a court finds a provision unenforceable, the rest of these terms will continue to apply where it can fairly do so. Please contact us first if you wish, so we have an opportunity to resolve a problem; you are not required to use our complaints process before exercising your legal rights.",
      },
    ],
  },
  privacy: {
    title: "Privacy Notice",
    version: "1.5-draft",
    blocks: [
      {
        type: "paragraph",
        text: "Draft for review | Version 1.5 | Updated 26 November 2026",
      },
      {
        type: "paragraph",
        text: "Effective date: [PUBLICATION DATE]",
      },
      {
        type: "paragraph",
        text: "This notice explains how OnlyBins uses personal information when you browse the app, create an account, upload photos, vote, appear on leaderboards, contact us or have an approved bin featured on our own social accounts. It also explains your choices and rights.",
      },
      {
        type: "heading",
        text: "1 Who is responsible for your information",
      },
      {
        type: "paragraph",
        text: 'OnlyBins is operated by Adam Herriott as an individual. Adam Herriott is the controller responsible for deciding why and how your personal information is used. In this notice, "OnlyBins", "we", "us" and "our" mean Adam Herriott operating OnlyBins.',
      },
      {
        type: "paragraph",
        text: "For privacy questions, requests or complaints, email support@onlybins.app. General enquiries can go to hello@onlybins.app.",
      },
      {
        type: "heading",
        text: "2 Information we collect and where it comes from",
      },
      {
        type: "bullet",
        text: "Account information. Your email address, username, optional display name, account identifier, account dates and the authentication and session information needed to sign you in. We also record your Terms version, the server date of agreement and your declaration that you are 18 or over. This is a self-declaration, not a verified date of birth. Existing beta users are asked at launch; their agreement is not backdated. These records are private.",
      },
      {
        type: "bullet",
        text: "Your content. Bin photos, titles, captions, categories, submitted cities and countries, upload dates, moderation status and any profile picture you choose to provide.",
      },
      {
        type: "bullet",
        text: "Voting and activity. Which bins you love or pass, when you vote, your uploads and the scores, rankings and activity totals calculated from that information.",
      },
      {
        type: "bullet",
        text: "Messages and reports. Enquiries, feedback, privacy requests, report reasons and status, and moderation actions with relevant account identifiers, reasons and dates. Someone else may provide information about you in a report or upload.",
      },
      {
        type: "bullet",
        text: "Technical information. Our app and its providers may process IP addresses, browser and device details, access times, requested pages, errors and security events when delivering and protecting the service.",
      },
      {
        type: "bullet",
        text: "Social-feature administration. Requests not to feature your uploads, the date and outcome of those requests, and references to our own posts containing your bin so we can manage and remove them.",
      },
      {
        type: "paragraph",
        text: "We obtain this information from you, from your use of OnlyBins, from our service providers and, where relevant, from people who upload content or report concerns.",
      },
      {
        type: "paragraph",
        text: "Normal app uploads resize and re-encode bin and profile photos in your browser before upload. This is designed to remove embedded EXIF details, including GPS location, from the uploaded copy. The city and country you enter are stored separately.",
      },
      {
        type: "heading",
        text: "3 Why we use information and our lawful bases",
      },
      {
        type: "paragraph",
        text: "UK data protection law requires a lawful basis for each use of personal information. The following bases apply to the activities described.",
      },
      {
        type: "table",
        rows: [
          ["Purpose", "Lawful basis and reason"],
          [
            "Create and manage your account; authenticate you; deliver account and password reset messages.",
            "Contract: necessary to provide the account service you request under our Terms of Use.",
          ],
          [
            "Store and display content you submit; record votes; avoid duplicate voting; create a bin card when you request one.",
            "Contract: necessary to provide these requested app features.",
          ],
          [
            "Display community rankings and activity totals with usernames and chosen avatars.",
            "Legitimate interests: recognising contributions and running the public OnlyBins community, balanced against users' privacy and reasonable expectations.",
          ],
          [
            "Feature selected approved bins, their public details and usernames in OnlyBins' LinkedIn and Instagram highlights promoting the app; manage objections and removal.",
            "Proposed legitimate interests: promoting the OnlyBins community through limited, expected public features with clear notice and a simple way to object.",
          ],
          [
            "Keep private evidence of the Terms version you agreed to and your 18+ declaration.",
            "Legitimate interests: demonstrating that account rules were accepted, administering adult accounts and handling related queries. We use minimal private records and do not collect a date of birth for this purpose.",
          ],
          [
            "Review uploads and reports; prevent abuse and vote manipulation; secure the service; diagnose faults and resolve disputes.",
            "Legitimate interests: keeping OnlyBins safe, reliable and fair and protecting people's rights. We limit information to what those purposes require.",
          ],
          [
            "Comply with applicable data protection duties, binding legal requests and any tax or accounting duties for support payments.",
            "Legal obligation: where the particular law requires us to use or retain the information.",
          ],
          [
            "Use optional browser technologies for purposes requiring consent, if introduced.",
            "Consent: only for the specific optional use you agree to. Section 7 explains your choices.",
          ],
        ],
      },
      {
        type: "paragraph",
        text: "You need to provide an email address, username and the sign-in information required by the registration process to have an account. Without them we cannot provide it. Uploading photos and adding an avatar are optional.",
      },
      {
        type: "paragraph",
        text: "Scores and rankings are calculated automatically from recorded votes and activity. They are for fun and do not carry a prize or entitlement. No other use of account information or uploads is planned for launch beyond the app, community results, support/moderation, necessary service messages, optional support contributions and the limited social highlights described here.",
      },
      {
        type: "heading",
        text: "4 Information that becomes public",
      },
      {
        type: "paragraph",
        text: "Approved bin photos, titles, captions, categories, cities and countries, uploader usernames and record dates are intended to be public. For an uploader with an approved bin, their display name, avatar reference, internal account identifier and profile creation and update dates can also be retrieved. Leaderboard positions and activity totals may be visible. Shareable bin cards can include the photo, caption, username, location and score.",
      },
      {
        type: "paragraph",
        text: "Public content can be viewed outside OnlyBins, shared to other services, downloaded or indexed by search engines where access permits. Your account email is not intended to appear on a public profile or bin card.",
      },
      {
        type: "paragraph",
        text: "We keep your individual love and pass choices with your account to record your voting history and calculate results. Public results show scores and activity totals. The account access rules restrict the underlying individual vote records to the voter.",
      },
      {
        type: "paragraph",
        text: "Use a username instead of your real name if you prefer. Keep private addresses, identifiable children, address labels, number plates and other people's personal details out of bin uploads. Use a general location rather than someone's home address. Contact support@onlybins.app if an upload contains information about you that should be removed.",
      },
      {
        type: "paragraph",
        text: 'OnlyBins may select an approved bin for its own LinkedIn or Instagram posts, such as "Bin of the Week", to promote the app and recognise community contributions. A feature may include the approved photo, title, caption, submitted city/country, score and uploader username. It does not include your account email, private vote records or profile photograph. The content licence is explained in the Terms of Use; it is not consent to promotional emails.',
      },
      {
        type: "paragraph",
        text: "You can ask us not to feature a bin or your uploads by emailing support@onlybins.app. We will stop using the affected content in our own promotional posts and remove our own existing features containing it as soon as reasonably practicable, allowing for platform processing. You can continue using OnlyBins. The platforms may hold information under their own policies, and other people may independently share copies.",
      },
      {
        type: "heading",
        text: "5 Who receives information",
      },
      {
        type: "paragraph",
        text: "Approved public content is available to other viewers as described above. Information is also handled by the service providers needed to operate OnlyBins, including providers of authentication, databases, image storage, hosting, security and email delivery.",
      },
      {
        type: "paragraph",
        text: "Supabase provides authentication, the database and image storage. Supabase Auth sends account-verification, password-reset and necessary security emails through Resend. Resend handles the recipient email address, message content and delivery information needed to send and troubleshoot these messages. Cloudflare hosts onlybins.app and provides domain, security and email-forwarding services. Messages to support@onlybins.app and hello@onlybins.app are forwarded to a personal Gmail account, provided by Google. Lovable is used for app development and previews. Google Fonts supplies the app fonts; font requests send Google technical information, including your IP address. LinkedIn and Instagram receive the public content included in our own social features.",
      },
      {
        type: "paragraph",
        text: "These providers handle information under the terms and privacy arrangements applicable to their services. Some act on our behalf; social platforms and payment providers also decide how to use information for their own services. We may disclose necessary information to professional advisers or public authorities where legally required, or where justified and lawful to address a specific security, safety or legal concern.",
      },
      {
        type: "paragraph",
        text: "If you choose to share a card through another app, that service handles the information you share under its own terms and privacy notice. Optional Ko-fi contributions use PayPal and do not buy goods, services or benefits. We may receive your display name, email address, contribution amount and message through Ko-fi, and transaction/contact details made available by PayPal, such as a name and email. Bank or card details are entered through the payment service, not into OnlyBins. Ko-fi and PayPal also keep their own records under their policies.",
      },
      {
        type: "heading",
        text: "6 Processing outside the UK",
      },
      {
        type: "paragraph",
        text: "Our Supabase project is configured for West EU (Ireland, eu-west-1). Providers may also process information elsewhere, including through support teams and subprocessors. Choosing a project region does not mean all processing stays there.",
      },
      {
        type: "paragraph",
        text: "These services may process information in the European Economic Area, the United States, Singapore and other countries used by their networks and subprocessors. For restricted transfers through Supabase, Cloudflare and Resend, the applicable data-processing terms provide contractual safeguards, including the UK Addendum to the standard contractual clauses where required. Google describes its use of UK adequacy arrangements, including the UK Extension to the EU–US Data Privacy Framework for covered transfers, and standard contractual clauses where needed. Google’s consumer privacy terms apply to the personal Gmail mailbox; we do not describe it as Google Workspace. Independent social and payment services explain their own transfers in their privacy notices. Contact us for the applicable safeguards and information about how to obtain a copy.",
      },
      {
        type: "paragraph",
        text: "Resend stores account-email content and delivery logs in the United States. Its data-processing agreement includes standard contractual clauses and the UK Addendum for UK transfers. We use its Ireland sending region; this controls sending location, not where Resend stores the information.",
      },
      {
        type: "paragraph",
        text: "You can contact support@onlybins.app for information about the safeguards used and how to obtain a copy, with confidential information redacted where necessary.",
      },
      {
        type: "heading",
        text: "7 Cookies and storage on your device",
      },
      {
        type: "paragraph",
        text: "Cookies and similar technologies can hold information on your device. OnlyBins uses browser local storage for sign-in sessions and session storage to prevent repeated reloads if an app update fails to load. The sign-out process clears the app sign-in session.",
      },
      {
        type: "paragraph",
        text: "Your sign-in session can persist across visits until you sign out or it is otherwise ended. The current setup has no fixed overall session limit or inactivity timeout; short-lived access tokens last one hour and are renewed while a session remains valid. Session storage used to recover from an app-update loading failure lasts for the browser tab’s session. Cloudflare’s optional Web Analytics is switched off for launch. We do not add advertising trackers or optional analytics as part of this launch. Hosting and security providers may still process the technical information described above to deliver and protect the app.",
      },
      {
        type: "paragraph",
        text: "We ask before using technologies that require consent and provide a way to refuse and withdraw that consent. Where a lawful exception applies, we provide the information and any objection control it requires. Browser settings can also remove or block stored information, although blocking essential session storage may stop sign-in working.",
      },
      {
        type: "heading",
        text: "8 How long we keep information and how deletion works",
      },
      {
        type: "paragraph",
        text: "We keep personal information only while it is needed for the purposes in this notice. Account closure and routine retention reviews are handled manually at launch; they do not depend on a self-service delete button. The following retention rules apply.",
      },
      {
        type: "bullet",
        text: "Account and activity records. Kept while your account is open. When we complete a verified account-closure request, we delete your live account information, including your profile, avatar, uploaded bin photos and voting history, along with account-linked personal records. We do not replace this with an indefinite identifiable archive.",
      },
      {
        type: "bullet",
        text: "Uploads and avatars. Kept to display your submitted content until it is removed or the account closes. If moderation rejects a bin upload, we hide it and start deleting its photo and upload record immediately. Interrupted deletion remains hidden and is retried; we do not keep a rejected-photo appeal archive. Unfinished uploads are reviewed and removed when no longer needed. We do not use an indefinite identifiable archive.",
      },
      {
        type: "bullet",
        text: "Support and moderation records. An open matter is kept while it is being handled. Routine support conversations and resolved reports or moderation notes are deleted 30 days after resolution. Account-linked personal information is deleted sooner as part of account closure. A rejected image is not retained with a moderation note. A specific record required by a particular law is limited to that duty and explained to you.",
      },
      {
        type: "bullet",
        text: "Contribution records. Ko-fi and PayPal keep their own payment records under their policies. Any contribution records we hold are kept only as needed to handle a payment query or a specific applicable legal duty.",
      },
      {
        type: "bullet",
        text: "Social-feature records. A current account preference not to be featured is kept while the account is open so we can honour it. We keep references to our own relevant social posts while needed to manage their use and removal. On account closure or content removal, we remove our corresponding features and delete the associated personal records.",
      },
      {
        type: "bullet",
        text: "Account-email delivery records. Resend normally keeps sent email content and delivery logs for 30 days; backup copies persist for seven days. We include those records when handling an erasure request and ask Resend to remove specific sent emails earlier where required. Information lawfully retained for a particular security or legal need is restricted to that purpose.",
      },
      {
        type: "bullet",
        text: "Technical logs and backups. Supabase’s published retention for API and database logs on the current Free plan is one day. This plan does not include customer-restorable scheduled project backups, and we do not keep separate manual user-data exports or backups. Hosting, security, email and payment providers may retain operational, security or recovery information under their applicable policies. Such provider-held copies are not a live app archive and are not used by us for continued public display or promotion.",
      },
      {
        type: "paragraph",
        text: "Email support@onlybins.app to request account deletion or removal of an upload. Contacting us from your account email helps us verify the request. If you cannot access it, we can discuss another proportionate check.",
      },
      {
        type: "paragraph",
        text: "Account records and stored image files need separate deletion steps. We check both and confirm when the account-closure process is complete. A failed cleanup is investigated and retried. Restricted provider backups awaiting expiry are kept beyond normal use; they are not used as a live archive or for promotion. If a backup is restored, we reapply completed deletion requests before using the restored data.",
      },
      {
        type: "paragraph",
        text: "We cannot guarantee recall of copies other people have independently downloaded or shared. Where data protection law requires us to tell recipients or take reasonable steps concerning published information, we will do so.",
      },
      {
        type: "heading",
        text: "9 Service messages",
      },
      {
        type: "paragraph",
        text: "We use your email for account verification, password resets, necessary security or service messages and replies to your enquiries. We do not send promotional emails at launch. Service messages do not depend on marketing permission. We do not enable open or click tracking for these account messages.",
      },
      {
        type: "paragraph",
        text: "Promotional social posts described in section 4 do not sign you up for promotional emails. If we introduce promotional emails, we will update this notice and explain any separate choice before signing you up. Agreeing to our Terms of Use or reading this notice is not blanket marketing consent.",
      },
      {
        type: "heading",
        text: "10 Your data protection rights",
      },
      {
        type: "paragraph",
        text: "Depending on the circumstances, you can ask to access your personal information, correct it, erase it, restrict its use or receive information you provided in a portable format where the law provides for this. You can also withdraw consent for a use based on consent.",
      },
      {
        type: "paragraph",
        text: "Your right to object: you can object, for reasons relating to your circumstances, to processing based on legitimate interests, including public community rankings. We will consider the objection and stop unless the law allows us to continue. You can ask us not to use your uploads in our own promotional features, and we will honour that request. You can object to direct marketing at any time, and we will stop that marketing.",
      },
      {
        type: "paragraph",
        text: "Email support@onlybins.app to exercise a right. Requests are normally free. We respond without undue delay and normally within one month, subject to the time limits and permitted extensions in data protection law. We may ask for reasonable information to verify your identity or clarify a request. If we cannot fulfil it, we will explain why and your options.",
      },
      {
        type: "heading",
        text: "11 Age and information about children",
      },
      {
        type: "paragraph",
        text: "OnlyBins accounts are intended for people aged 18 and over. Do not upload bin photos showing identifiable children. If we learn that an account belongs to someone under 18, we will take proportionate steps to restrict it, investigate and remove information that should not be retained. Anyone, including a child or parent, can raise a privacy concern without having an account.",
      },
      {
        type: "heading",
        text: "12 Privacy complaints",
      },
      {
        type: "paragraph",
        text: "You can complain about our handling of personal information by emailing support@onlybins.app. We will acknowledge a data protection complaint within 30 days, investigate without undue delay, keep you informed and explain the outcome.",
      },
      {
        type: "paragraph",
        text: "You also have the right to complain to the UK Information Commissioner's Office. Visit https://ico.org.uk/make-a-complaint/ or call 0303 123 1113. Contacting us gives us an opportunity to resolve the issue and does not remove your legal rights.",
      },
      {
        type: "heading",
        text: "13 Changes to this notice",
      },
      {
        type: "paragraph",
        text: "We will update this notice when our processing changes and show the new version and effective date. We will explain material changes through the app or email as appropriate and obtain a new permission where the law requires it.",
      },
    ],
  },
};
export function legalDocumentSnapshot(document: "terms" | "privacy"): string {
  return JSON.stringify(legalDocuments[document]);
}
