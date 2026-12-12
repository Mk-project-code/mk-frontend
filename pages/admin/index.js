import { getCurrentStaff, getDefaultTabForRole } from "@/lib/staffAuth";

// /admin bounces straight to the signed-in staff member's default tab (or
// the staff login page), matching ADMIN_DEFAULT_TAB in the source.
export default function AdminIndex() {
  return null;
}

export async function getServerSideProps({ req }) {
  const staff = await getCurrentStaff(req);
  const destination = staff ? `/admin/${await getDefaultTabForRole(req, staff.role)}` : "/admin/login";
  return { redirect: { destination, permanent: false } };
}
