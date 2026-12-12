export const getProduct = async (admin, productId) => {
  const response = await admin.graphql(
    `#graphql
      query GetProduct($id: ID!) {
        product(id: $id) {
          id
          title
          handle
          onlineStoreUrl
          status

          featuredImage {
            url
            altText
          }
        }
      }
    `,
    {
      variables: {
        id: productId,
      },
    },
  );

  const { data, errors } = await response.json();

  if (errors?.length) {
    console.error("Failed to fetch product", { productId, errors });
    return null;
  }

  return data?.product ?? null;
};

export async function getProductByHandle(admin, handle) {
  const response = await admin.graphql(
    `#graphql
      query GetReviewImportProduct($identifier: ProductIdentifierInput!) {
        productByIdentifier(identifier: $identifier) {
          id
          handle
          title
        }
      }
    `,
    { variables: { identifier: { handle } } },
  );
  const result = await response.json();
  if (!response.ok || result.errors?.length) {
    throw new Error("Unable to look up the product in Shopify");
  }
  return result.data?.productByIdentifier ?? null;
}
