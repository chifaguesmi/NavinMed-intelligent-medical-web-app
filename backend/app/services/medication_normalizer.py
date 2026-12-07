"""
Service de normalisation des noms de médicaments
Utilise fuzzy matching + stemming pour éviter les bypasses
"""
from difflib import SequenceMatcher
from typing import Tuple
import re


class MedicationNormalizer:
    """Normalise et compare les noms de médicaments."""

    @staticmethod
    def normalize(name: str) -> str:
        """Normalise un nom de médicament pour comparaison."""
        if not name:
            return ""
        name = name.lower().strip()
        name = re.sub(r'[^a-zàâäæéèêëïîôœüù0-9 ]', '', name)
        name = re.sub(r'\s+', ' ', name)
        return name

    @staticmethod
    def similarity(name1: str, name2: str) -> float:
        """Retourne la similarité entre 2 noms (0-1)."""
        n1 = MedicationNormalizer.normalize(name1)
        n2 = MedicationNormalizer.normalize(name2)
        if not n1 or not n2:
            return 0.0
        return SequenceMatcher(None, n1, n2).ratio()

    @staticmethod
    def fuzzy_match(medication: str, candidates: list, threshold: float = 0.75) -> Tuple[bool, str]:
        """
        Cherche un fuzzy match dans les candidats.
        Retourne (found: bool, matched_name: str)
        """
        if not medication:
            return False, ""

        for candidate in candidates:
            similarity = MedicationNormalizer.similarity(medication, candidate)
            if similarity >= threshold:
                return True, candidate

        return False, ""

    @staticmethod
    def extract_active_ingredient(name: str) -> str:
        """
        Extrait l'ingrédient actif probable d'un nom commercial.
        Ex: "Amoxicilline 500mg" → "Amoxicilline"
        """
        name = MedicationNormalizer.normalize(name)
        parts = name.split()
        if parts:
            first_word = parts[0]
            if len(first_word) > 3:
                return first_word
        return name
