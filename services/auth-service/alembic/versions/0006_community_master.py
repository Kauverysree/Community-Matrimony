"""add communities and sub_communities master data tables

Revision ID: 0006_community_master
Revises: 0005_admin_profile_fields
Create Date: 2026-08-11

"""
import uuid
from datetime import datetime, timezone
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0006_community_master"
down_revision: Union[str, None] = "0005_admin_profile_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Seed data mirrors apps/web/lib/admin/community-master-data.ts (the
# religion -> community -> sub-community taxonomy already used by the admin
# UI) so the new DB-backed dropdowns start from the same reference list
# instead of an empty table.
RELIGION_MASTER: dict[str, dict[str, list[str]]] = {
    "Hindu": {
        "Brahmin": ["Iyer", "Iyengar", "Smartha", "Havyaka", "Namboodiri", "Saraswat", "Chitpavan", "Deshastha", "Karhade", "Kanyakubj", "Gaur", "Maithil", "Bhumihar", "Telugu Brahmin", "Vaidiki", "Velanadu", "Vellanadu", "Shivalli", "Kota", "Madhwa"],
        "Vanniyar": ["Naicker", "Gounder Vanniyar", "Palli", "Agnikula Kshatriya"],
        "Mudaliar": ["Sengunthar", "Thuluva Vellalar", "Agamudai Mudali", "Isai Vellalar"],
        "Chettiar": ["Nagarathar", "Devanga Chettiar", "Beri Chetty", "Vaniyar", "Komati"],
        "Gounder": ["Kongu Vellalar", "Vettuva Gounder", "Padaiyachi", "Nattu Gounder"],
        "Naidu": ["Balija", "Kamma", "Kapu", "Gavara", "Velama"],
        "Reddy": ["Panta Reddy", "Motati", "Pakanati", "Pedakanti"],
        "Nair": ["Menon", "Kurup", "Pillai", "Panicker"],
        "Kshatriya": ["Rajput", "Maratha", "Khandayat", "Bunt"],
        "Yadav": ["Ahir", "Golla", "Konar", "Gop"],
        "Vishwakarma": ["Kammalar", "Achari", "Goldsmith", "Blacksmith", "Carpenter", "Sculptor"],
        "Scheduled Castes": ["Paraiyar", "Arunthathiyar", "Chakkiliyar", "Madiga", "Mala", "Jatav", "Mahar"],
        "Scheduled Tribes": ["Irula", "Toda", "Kurumba", "Gond", "Bhil", "Santhal", "Mizo", "Khasi"],
    },
    "Muslim": {
        "Sunni": ["Hanafi", "Shafi", "Maliki", "Hanbali"],
        "Shia": ["Ithna Ashari", "Bohra", "Khoja"],
        "Community": ["Mappila", "Rowther", "Labbai", "Ansari", "Qureshi", "Pathan", "Syed", "Sheikh", "Mughal"],
    },
    "Christian": {
        "Roman Catholic": ["Latin Catholic", "Syrian Catholic"],
        "Orthodox": ["Syrian Orthodox", "Jacobite", "Mar Thoma", "Knanaya"],
        "Protestant": ["CSI", "CNI", "Pentecostal"],
    },
    "Sikh": {
        "Jat Sikh": [], "Khatri": [], "Ramgarhia": [], "Arora": [], "Lubana": [], "Mazhabi": [],
    },
    "Jain": {
        "Digambar": ["Terapanthi"],
        "Shwetambar": ["Oswal", "Agarwal Jain"],
    },
    "Buddhist": {
        "Neo Buddhist": [], "Tibetan": [], "Mahayana": [], "Theravada": [],
    },
    "Parsi (Zoroastrian)": {
        "Irani": [], "Parsi": [],
    },
}


def upgrade() -> None:
    op.create_table(
        "communities",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("religion", sa.String(100), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_communities_religion", "communities", ["religion"])

    op.create_table(
        "sub_communities",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("community_id", UUID(as_uuid=True), sa.ForeignKey("communities.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sub_communities_community_id", "sub_communities", ["community_id"])

    communities_table = sa.table(
        "communities",
        sa.column("id", UUID(as_uuid=True)),
        sa.column("religion", sa.String),
        sa.column("name", sa.String),
        sa.column("created_at", sa.DateTime(timezone=True)),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )
    sub_communities_table = sa.table(
        "sub_communities",
        sa.column("id", UUID(as_uuid=True)),
        sa.column("community_id", UUID(as_uuid=True)),
        sa.column("name", sa.String),
        sa.column("created_at", sa.DateTime(timezone=True)),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )

    now = datetime.now(timezone.utc)
    community_rows = []
    sub_community_rows = []
    for religion, communities in RELIGION_MASTER.items():
        for community_name, sub_names in communities.items():
            community_id = uuid.uuid4()
            community_rows.append(
                {"id": community_id, "religion": religion, "name": community_name, "created_at": now, "updated_at": now}
            )
            for sub_name in sub_names:
                sub_community_rows.append(
                    {"id": uuid.uuid4(), "community_id": community_id, "name": sub_name, "created_at": now, "updated_at": now}
                )

    op.bulk_insert(communities_table, community_rows)
    op.bulk_insert(sub_communities_table, sub_community_rows)


def downgrade() -> None:
    op.drop_index("ix_sub_communities_community_id", table_name="sub_communities")
    op.drop_table("sub_communities")
    op.drop_index("ix_communities_religion", table_name="communities")
    op.drop_table("communities")
