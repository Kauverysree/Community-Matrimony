"""add generic master_list_items table for rasi, nakshatra, qualification, district

Revision ID: 0007_master_lists
Revises: 0006_community_master
Create Date: 2026-08-12

"""
import uuid
from datetime import datetime, timezone
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0007_master_lists"
down_revision: Union[str, None] = "0006_community_master"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

RASIS = [
    "Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya",
    "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena",
]

NAKSHATRAS = [
    "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
    "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
    "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
    "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
    "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
]

QUALIFICATIONS = [
    "SSLC / 10th", "HSC / 12th", "Diploma", "B.A", "B.Sc", "B.Com",
    "B.E / B.Tech", "B.E CSE", "B.Tech IT", "BBA", "BCA", "LLB",
    "MBBS", "BDS", "M.A", "M.Sc", "M.Com", "M.E / M.Tech",
    "MBA", "MBA Finance", "MCA", "MD", "M.Sc Nursing", "CA", "CS", "PhD",
]

# District lists cover the same six states already offered in the wizard's
# State dropdown (apps/web ProfileWizard.tsx STATES) — each district row's
# `parent` is the state name, mirroring how SubCommunity.community_id scopes
# to its parent Community.
DISTRICTS: dict[str, list[str]] = {
    "Tamil Nadu": [
        "Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri",
        "Dindigul", "Erode", "Kallakurichi", "Kancheepuram", "Kanyakumari", "Karur",
        "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris",
        "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga",
        "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli",
        "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore",
        "Viluppuram", "Virudhunagar",
    ],
    "Karnataka": [
        "Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar",
        "Chamarajanagar", "Chikballapur", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada",
        "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu",
        "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga",
        "Tumakuru", "Udupi", "Uttara Kannada", "Vijayapura", "Yadgir", "Vijayanagara",
    ],
    "Kerala": [
        "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam",
        "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
        "Thiruvananthapuram", "Thrissur", "Wayanad",
    ],
    "Andhra Pradesh": [
        "Anantapur", "Chittoor", "East Godavari", "Guntur", "Krishna", "Kurnool",
        "Nellore", "Prakasam", "Srikakulam", "Visakhapatnam", "Vizianagaram",
        "West Godavari", "YSR Kadapa",
    ],
    "Telangana": [
        "Adilabad", "Bhadradri Kothagudem", "Hyderabad", "Jagtial", "Jangaon",
        "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar",
        "Khammam", "Komaram Bheem", "Mahabubabad", "Mahabubnagar", "Mancherial",
        "Medak", "Medchal Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda",
        "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla",
        "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad",
        "Wanaparthy", "Warangal Rural", "Warangal Urban", "Yadadri Bhuvanagiri",
    ],
    "Maharashtra": [
        "Ahmednagar", "Akola", "Amravati", "Aurangabad", "Beed", "Bhandara",
        "Buldhana", "Chandrapur", "Dhule", "Gadchiroli", "Gondia", "Hingoli",
        "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban",
        "Nagpur", "Nanded", "Nandurbar", "Nashik", "Osmanabad", "Palghar",
        "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara",
        "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal",
    ],
}


def upgrade() -> None:
    op.create_table(
        "master_list_items",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("category", sa.String(30), nullable=False),
        sa.Column("parent", sa.String(100), nullable=True),
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_master_list_items_category", "master_list_items", ["category"])
    op.create_index("ix_master_list_items_category_parent", "master_list_items", ["category", "parent"])

    table = sa.table(
        "master_list_items",
        sa.column("id", UUID(as_uuid=True)),
        sa.column("category", sa.String),
        sa.column("parent", sa.String),
        sa.column("name", sa.String),
        sa.column("created_at", sa.DateTime(timezone=True)),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )

    now = datetime.now(timezone.utc)
    rows = []
    for name in RASIS:
        rows.append({"id": uuid.uuid4(), "category": "rasi", "parent": None, "name": name, "created_at": now, "updated_at": now})
    for name in NAKSHATRAS:
        rows.append({"id": uuid.uuid4(), "category": "nakshatra", "parent": None, "name": name, "created_at": now, "updated_at": now})
    for name in QUALIFICATIONS:
        rows.append({"id": uuid.uuid4(), "category": "qualification", "parent": None, "name": name, "created_at": now, "updated_at": now})
    for state, districts in DISTRICTS.items():
        for name in districts:
            rows.append({"id": uuid.uuid4(), "category": "district", "parent": state, "name": name, "created_at": now, "updated_at": now})

    op.bulk_insert(table, rows)


def downgrade() -> None:
    op.drop_index("ix_master_list_items_category_parent", table_name="master_list_items")
    op.drop_index("ix_master_list_items_category", table_name="master_list_items")
    op.drop_table("master_list_items")
