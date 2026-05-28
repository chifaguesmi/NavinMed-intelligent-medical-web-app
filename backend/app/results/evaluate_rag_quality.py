# Script d'évaluation manuelle
evaluation_results = {
    "accuracy": [],  # 0-100%
    "relevance": [],  # 0-100%
    "completeness": [],  # 0-100%
    "clarity": []  # 0-100%
}

test_queries = [
    "Patient a-t-il des allergies ?",
    "Quel est le diagnostic ?",
    "Quels médicaments prescrit ?",
    "Résultats des derniers tests ?",
    "Antécédents familiaux ?"
]

print("🔍 RAG Quality Evaluation")
print("=" * 60)

for query in test_queries:
    print(f"\nQuery: {query}")
    print("-" * 60)
    
    # Appelle le RAG
    response = call_rag_endpoint(query)
    answer = response["answer"]
    
    print(f"Answer:\n{answer}\n")
    
    # Score chaque aspect
    accuracy = int(input("Accuracy (0-100): "))
    relevance = int(input("Relevance (0-100): "))
    completeness = int(input("Completeness (0-100): "))
    clarity = int(input("Clarity (0-100): "))
    
    evaluation_results["accuracy"].append(accuracy)
    evaluation_results["relevance"].append(relevance)
    evaluation_results["completeness"].append(completeness)
    evaluation_results["clarity"].append(clarity)

# Calculate averages
summary = {
    "avg_accuracy": sum(evaluation_results["accuracy"]) / len(test_queries),
    "avg_relevance": sum(evaluation_results["relevance"]) / len(test_queries),
    "avg_completeness": sum(evaluation_results["completeness"]) / len(test_queries),
    "avg_clarity": sum(evaluation_results["clarity"]) / len(test_queries),
    "overall_score": sum([
        sum(evaluation_results[k]) for k in evaluation_results.keys()
    ]) / (len(test_queries) * 4)
}

print("\n" + "=" * 60)
print("📊 QUALITY SUMMARY")
print("=" * 60)
print(f"Avg Accuracy: {summary['avg_accuracy']:.1f}%")
print(f"Avg Relevance: {summary['avg_relevance']:.1f}%")
print(f"Avg Completeness: {summary['avg_completeness']:.1f}%")
print(f"Avg Clarity: {summary['avg_clarity']:.1f}%")
print(f"Overall Score: {summary['overall_score']:.1f}%")

# Save to file
with open("rag_quality_evaluation.json", "w") as f:
    json.dump(summary, f, indent=2)