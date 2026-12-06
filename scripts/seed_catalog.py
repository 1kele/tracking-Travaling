"""Populate the local demonstration catalog without overwriting existing content."""
import asyncio
import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from backend.database import get_session_factory
from backend.models import City, Place


async def seed_catalog() -> None:
    data = json.loads(Path(__file__).with_name("demo_catalog.json").read_text(encoding="utf-8"))
    sessions = get_session_factory()
    created = descriptions = 0
    try:
        async with sessions.begin() as session:
            for entry in data:
                await session.execute(
                    insert(City).values(
                        **{key: entry[key] for key in ("name", "country", "lat", "lon", "description")}
                    ).on_conflict_do_nothing(index_elements=[City.name, City.country])
                )
                city = await session.scalar(
                    select(City).where(City.name == entry["name"], City.country == entry["country"]).with_for_update()
                )
                if not city.description:
                    city.description = entry["description"]
                    descriptions += 1
                for fields in entry["places"]:
                    # City lock makes repeated and concurrent runs safe for this seed.
                    place = await session.scalar(
                        select(Place).where(Place.city_id == city.id, Place.name == fields["name"])
                        .order_by(Place.id).limit(1)
                    )
                    if place is None and "address" in fields:
                        place = Place(
                            city_id=city.id,
                            **{key: fields[key] for key in ("name", "category", "address", "lat", "lon", "description")},
                        )
                        session.add(place)
                        created += 1
                    elif place is not None and not place.description:
                        place.description = fields["description"]
                        descriptions += 1
        print(f"Added places: {created}; filled descriptions: {descriptions}")
    finally:
        await sessions.kw["bind"].dispose()


if __name__ == "__main__":
    asyncio.run(seed_catalog())
