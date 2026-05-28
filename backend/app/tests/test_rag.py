import requests
import json
from datetime import datetime
import time

BASE_URL = "http://localhost:8000"
TOKEN = "your_token_here"

HEADERS = {
    "Authorization": f"Bearer {TOKEN}",
    "Content-Type": "application/json"
}

# Test queries
TEST_CASES = [
    {
        "query": "Quels sont les antécédents médicaux ?",
        "patient_name": "Patient 1",
        "language": "fr"
    },
    {
        "query": "Allergies documentées ?",
        "patient_name": "Patient 1",
        "language": "fr"
    },
    {
        "query": "Résultats du dernier test sanguin ?",
        "patient_name": "Patient 1",
        "language": "fr"
    },
    {
        "query": "Quels traitements actuels ?",
        "patient_name": "Patient 1",
        "language": "fr"
    },
    {
        "query": "What are the recent findings ?",
        "patient_name": "Patient 2",
        "language": "en"
    }
]

results = {
    "test_date": datetime.now().isoformat(),
    "total_tests": len(TEST_CASES),
    "results": [],
    "metrics": {
        "avg_latency_ms": 0,
        "success_rate": 0,
        "avg_sources_found": 0
    }
}

print("🔍 Testing RAG System...")
print("=" * 60)

latencies = []
success_count = 0

for i, test in enumerate(TEST_CASES, 1):
    print(f"\n✓ Test {i}/{len(TEST_CASES)}")
    print(f"  Query: {test['query']}")
    
    start_time = time.time()
    
    try:
        response = requests.post(
            f"{BASE_URL}/ai/rag",
            headers=HEADERS,
            json=test,
            timeout=10
        )
        
        latency = (time.time() - start_time) * 1000  # Convert to ms
        latencies.append(latency)
        
        if response.status_code == 200:
            data = response.json()
            success_count += 1
            
            result = {
                "test_number": i,
                "query": test["query"],
                "latency_ms": round(latency, 2),
                "sources_found": data.get("sources_count", 0),
                "answer_length": len(data.get("answer", "")),
                "patient": data.get("patient"),
                "status": "✓ Success"
            }
            
            results["results"].append(result)
            
            print(f"  ⏱️  Latency: {latency:.2f}ms")
            print(f"  📄 Sources: {data.get('sources_count', 0)}")
            print(f"  📝 Answer length: {len(data.get('answer', ''))} chars")
            
        else:
            print(f"  ❌ Error: {response.status_code}")
            results["results"].append({
                "test_number": i,
                "query": test["query"],
                "status": "❌ Failed",
                "error": response.text
            })
    
    except Exception as e:
        print(f"  ❌ Exception: {str(e)}")
        results["results"].append({
            "test_number": i,
            "query": test["query"],
            "status": "❌ Error",
            "error": str(e)
        })

# Calculate metrics
results["metrics"]["avg_latency_ms"] = round(sum(latencies) / len(latencies), 2) if latencies else 0
results["metrics"]["success_rate"] = round((success_count / len(TEST_CASES)) * 100, 1)
results["metrics"]["avg_sources_found"] = round(
    sum([r.get("sources_found", 0) for r in results["results"]]) / len(TEST_CASES), 1
)

# Save results to file
with open("rag_test_results.json", "w") as f:
    json.dump(results, f, indent=2, ensure_ascii=False)

# Display summary
print("\n" + "=" * 60)
print("📊 TEST SUMMARY")
print("=" * 60)
print(f"Total Tests: {results['metrics']['success_rate']}% ({success_count}/{len(TEST_CASES)})")
print(f"Avg Latency: {results['metrics']['avg_latency_ms']}ms")
print(f"Avg Sources Found: {results['metrics']['avg_sources_found']}")
print(f"\n✅ Results saved to: rag_test_results.json")