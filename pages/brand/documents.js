import Head from "next/head";
import { FileText } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import EmptyState from "@/components/EmptyState";
import { requireBrand } from "@/lib/brandAuth";

export default function BrandDocumentsPage({ brand }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Documents | MontKailash brand portal</title>
      </Head>
      <EmptyState
        icon={FileText}
        title="Coming soon"
        description="Contracts, compliance documents and lab reports will live here."
        actionHref="/brand"
        actionLabel="Back to Home"
      />
    </BrandShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;
  return { props: { brand: guard.brand } };
}
