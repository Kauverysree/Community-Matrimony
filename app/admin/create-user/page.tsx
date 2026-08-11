import { CreateMemberForm } from "@/components/auth/CreateMemberForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminCreateUserPage() {
  return (
    <div className="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle>Create a new user</CardTitle>
          <CardDescription>Add a community member and assign their role.</CardDescription>
        </CardHeader>
        <CardContent>
          <CreateMemberForm />
        </CardContent>
      </Card>
    </div>
  );
}
