export default function EmailReply({ outgoingRequestEmail, brandSettings }) {
  return (
    <>
      <div class="email-reply">
        {brandSettings.storeLogo && (
          <div class="qr-header">
            <img src={brandSettings.storeLogo} alt="brand logo" />
          </div>
        )}
        <p class="qr-tagline">{brandSettings.storeTagline}</p>

        <hr class="qr-divider" />

        {/* <p class="qr-greeting">Hi Osman,</p> */}
        <p class="qr-message">{outgoingRequestEmail.replyEmailBody}</p>

        <div class="qr-card">
          <div class="qr-card-body">
            <div class="qr-card-title">Your review</div>
            {/* <div class="qr-rating">&#9733;&#9733;&#9733;&#9733;&#9733;</div> */}
            <p class="qr-quote">
              &ldquo;Good results, noticed a difference after a week.&rdquo;
            </p>
          </div>
        </div>

        <div class="qr-card">
          <div class="qr-card-body">
            <div class="qr-card-title">Reply from Glow Store</div>
            <p class="qr-quote">
              &ldquo;Thank you Osman! So glad it&rsquo;s working well for you
              &#127807;&rdquo;
            </p>
          </div>
        </div>

        <a href="#" class="qr-cta">
          {outgoingRequestEmail.replyEmailButton}
          {/* <span class="qr-cta-arrow">&#8594;</span> */}
        </a>

        <div class="qr-footer">
          <p class="qr-footer-meta">
            {brandSettings.emailFooterText}{" "}
            {brandSettings.emailFooterLinkText && (
              <a href={brandSettings.externalSettings?.footerTextLink || "#"}>
                {brandSettings.emailFooterLinkText}
              </a>
            )}
          </p>

          {brandSettings.isShowFooterBadge && (
            <p class="qr-footer-powered">
              Powered by <span class="qr-brand-highlight">Qorix Product Reviews App</span>
            </p>
          )}
        </div>
      </div>
      <style>
        {`
        :root {
          --store-logo-position: ${brandSettings.storeLogoPosition};
          --email-button-bg-color: ${brandSettings.emailPrimaryButtonColor};
          --email-button-text-color: ${brandSettings.emailButtonTextColor};
          --email-heading-color: ${brandSettings.emailHeadingColor};
          --email-bg : ${brandSettings.emailBackgroundColor};
          --email-body-text-color: ${brandSettings.emailBodyTextColor};
          --email-border-color: ${brandSettings.emailAccentBorderColor};
        }

        /* Mother selector: everything for this email lives under .email-reply */
        .email-reply {
            max-width: 500px;
            margin: 0 auto;
            background: var(--email-bg);
            border: 1px solid var(--email-border-color);
            border-radius: 14px;
            padding: 20px;
            box-sizing: border-box;
        }

        .email-reply .qr-header {
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: var(--store-logo-position);
            gap: 10px;
            margin-bottom: 18px;
        }

        .email-reply .qr-header img {
            width: 110px;
            max-width: 100%;
        }

        .email-reply .qr-logo-mark {
            width: 30px;
            height: 30px;
            border-radius: 50%;
            background: #1f8f4f;
            color: #ffffff;
            font-size: 17px;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }

        .email-reply .qr-brand {
            line-height: 1.05;
        }

        .email-reply .qr-brand-name {
            font-size: 19px;
            font-weight: 700;
            color: #1a1a1a;
            letter-spacing: 0.2px;
        }

        .email-reply .qr-brand-sub {
            font-size: 10px;
            font-weight: 600;
            color: #9a9a9a;
            letter-spacing: 2.5px;
        }

        .email-reply .qr-tagline {
            font-size: 14px;
            color: var(--email-body-text-color);
            margin: 0 0 18px;
        }

        .email-reply .qr-divider {
            border: none;
            border-top: 1px solid #e9e9e9;
            margin: 0 0 24px;
        }

        .email-reply .qr-greeting {
            font-size: 15px;
            font-weight: 700;
            color: #1a1a1a;
            margin: 0 0 12px;
        }

        .email-reply .qr-message {
            font-size: 14.5px;
            line-height: 1.55;
            color: var(--email-body-text-color);
            margin: 0 0 24px;
        }

        .email-reply .qr-card {
            display: flex;
            align-items: flex-start;
            gap: 14px;
            border: 1px solid #e9e9e9;
            border-radius: 8px;
            padding: 16px;
            margin-bottom: 16px;
        }

        .email-reply .qr-card-avatar {
            width: 44px;
            height: 44px;
            flex-shrink: 0;
            border-radius: 50%;
            border: 1px solid #d8d8d8;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .email-reply .qr-card-avatar svg {
            width: 22px;
            height: 22px;
            color: #b8b8b8;
        }

        .email-reply .qr-card-body {
            display: flex;
            flex-direction: column;
            gap: 6px;
            min-width: 0;
        }

        .email-reply .qr-card-title {
            font-size: 14.5px;
            font-weight: 700;
            color: var(--email-body-text-color);
        }

        .email-reply .qr-rating {
            font-size: 16px;
            color: #f5a623;
            letter-spacing: 2px;
            line-height: 1;
        }

        .email-reply .qr-quote {
            font-size: 14px;
            line-height: 1.5;
            color: var(--email-body-text-color);
            margin: 0;
        }

        .email-reply .qr-cta {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            width: 100%;
            background: var(--email-button-bg-color);
            color: var(--email-button-text-color);
            font-size: 15px;
            font-weight: 600;
            text-decoration: none;
            border: none;
            border-radius: 8px;
            padding: 15px 0;
            box-sizing: border-box;
            margin: 26px 0 30px;
            cursor: pointer;
        }

        .email-reply .qr-cta-arrow {
            font-size: 16px;
            line-height: 1;
        }

        .email-reply .qr-footer {
            text-align: center;
        }

        .email-reply .qr-footer-meta {
            font-size: 12.5px;
            color: rgb(from var(--email-body-text-color) r g b / 70%);
            margin: 0 0 6px;
        }

        .email-reply .qr-footer-meta a {
            color: rgb(from var(--email-body-text-color) r g b / 70%);
            text-decoration: underline;
        }

        .email-reply .qr-footer-powered {
            font-size: 13px;
            color: rgb(from var(--email-body-text-color) r g b / 50%);
            margin: 0;
        }

        .email-reply .qr-footer-powered .qr-brand-highlight {
            color: var(--email-button-bg-color);
            font-weight: 700;
        }
    `}
      </style>
    </>
  );
}
