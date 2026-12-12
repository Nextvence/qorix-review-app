import { useState } from "react";
import PropTypes from "prop-types";
import CustomSection from "../../../../../../components/essentials/CustomSection";
import AdvancedCSS from "../../../../components/elements/AdvanceCSS";

const SNIPPET_CODE = `{% assign qorix_card_product = card_product | default: closest.product | default: product %}
<div
  data-qorix-widget
  class="qorix-inline-widget mobile-display-none"
  x-data="
    TrustBar({
      productId: {{ qorix_card_product.id | default: 0 | json }},
      averageRating: {{ qorix_card_product.metafields.reviews.rating.value.rating | default: 0 | json }},
      totalReviews: {{ qorix_card_product.metafields.reviews.rating_count.value | default: 0 | json }}
    })
  "
  x-html="trustBarWidget"
></div>`;

export default function CardCodeSnippet({ customCss, handleCssChange }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(SNIPPET_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 1000);
    shopify.toast.show("Code copied to clipboard");
  };

  return (
    <CustomSection>
      <s-heading>Install ratings on product cards</s-heading>
      <CustomSection margin="15px 0 0" background="#F5F7F9">
        <s-grid gap="small">
          <s-paragraph color="subdued">
            Ratings on product cards require a one-time code snippet added to
            your theme. This only needs to be done once.
          </s-paragraph>
          <CustomSection
            background="#fff"
            borderRadius="8px"
            boxShadow="none"
            borderColor="#b3b3b3"
            padding="small"
          >
            <code
              style={{
                display: "block",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                fontSize: "13px",
                lineHeight: "1.4",
              }}
            >
              {SNIPPET_CODE}
            </code>
            <s-stack alignItems="end">
              <s-button
                icon={copied ? "clipboard-check" : "clipboard"}
                onClick={handleCopy}
              />
            </s-stack>
          </CustomSection>

          <s-ordered-list>
            <s-list-item>Copy the snippet above</s-list-item>
            <s-list-item>
              Go to <strong>Online Store</strong> → <strong>Themes</strong> →{" "}
              <strong>Edit code</strong>
            </s-list-item>
            <s-list-item>
              Open your product card template file and paste the snippet where
              you want ratings to appear
            </s-list-item>
          </s-ordered-list>
        </s-grid>
      </CustomSection>
      <AdvancedCSS css={customCss} setCss={handleCssChange} />
    </CustomSection>
  );
}

CardCodeSnippet.propTypes = {
  customCss: PropTypes.string,
  handleCssChange: PropTypes.func,
};
