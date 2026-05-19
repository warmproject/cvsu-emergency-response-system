import { useEffect, useState } from "react";
import { supabase } from "../supabase/supabaseClient";

export default function UsersPage() {

  const [users, setUsers] = useState([]);

  useEffect(() => {

    async function loadUsers() {

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      setUsers(data || []);

    }

    loadUsers();

  }, []);

  return (

    <section className="panel list-panel">

      <div className="panel-head">
        <h3>Registered Users</h3>
      </div>

      <div className="list">

        {users.map((user) => (

          <div key={user.id} className="list-item">

            <div>
              <strong>
                {user.full_name || user.email}
              </strong>

              <p>
                {user.department} • {user.role}
              </p>
            </div>

          </div>

        ))}

      </div>

    </section>
  );
}