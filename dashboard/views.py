from django.shortcuts import render
from django.http import JsonResponse
import pandas as pd
import os
import re
from django.conf import settings
from sklearn.feature_extraction.text import TfidfVectorizer, CountVectorizer
from sklearn.decomposition import LatentDirichletAllocation
from rake_nltk import Rake
from django.views.decorators.http import require_GET

import nltk
from nltk.tokenize import sent_tokenize
nltk.download('punkt_tab', quiet=True)

# Dataset path and cache
DATA_CSV_PATH = os.path.join(settings.BASE_DIR, 'dashboard', 'SNSF_Dataset_Fully_Cleaned.csv')
_df_cache = None

# Load dataset once and cache it
def load_dataframe():
    global _df_cache
    if _df_cache is None:
        _df_cache = pd.read_csv(DATA_CSV_PATH)
    return _df_cache.copy()

# Clean text for NLP models
def clean_text(text):
    text = re.sub(r'[^\w\s]', '', text)  # Remove punctuation
    text = re.sub(r'\d+', '', text)      # Remove numbers
    return text.lower().strip()

# Keyword extraction
def extract_keywords(df, model='tfidf'):
    texts = df['Title'].fillna('').astype(str).apply(clean_text).tolist()
    results = []

    if model == 'tfidf':
        vectorizer = TfidfVectorizer(stop_words='english')
        tfidf_matrix = vectorizer.fit_transform(texts)
        scores = tfidf_matrix.sum(axis=0).A1
        terms = vectorizer.get_feature_names_out()
        top = pd.DataFrame({'Keyword': terms, 'Score': scores}).sort_values(by='Score', ascending=False).head(10)

    elif model == 'rake':
        try:
            rake = Rake(sentence_tokenizer=sent_tokenize)
            keyword_scores = {}
            for text in texts:
                rake.extract_keywords_from_text(text)
                for score, phrase in rake.get_ranked_phrases_with_scores():
                    keyword_scores[phrase] = keyword_scores.get(phrase, 0) + score
            if not keyword_scores:
                return []
            top = pd.DataFrame(keyword_scores.items(), columns=['Keyword', 'Score']).sort_values(by='Score',
                                                                                                 ascending=False).head(
                10)
        except Exception as e:
            print("RAKE error:", e)
            return []
    elif model == 'lda':
        try:
            vectorizer = CountVectorizer(stop_words='english', max_df=0.95, min_df=2)
            doc_term_matrix = vectorizer.fit_transform(texts)
            if doc_term_matrix.shape[1] == 0:
                return []

            lda = LatentDirichletAllocation(n_components=1, random_state=42)
            lda.fit(doc_term_matrix)
            terms = vectorizer.get_feature_names_out()
            topic = lda.components_[0]
            top = pd.DataFrame({'Keyword': terms, 'Score': topic}).sort_values(by='Score', ascending=False).head(10)
        except ValueError:
            return []

    else:
        return []

    for _, row in top.iterrows():
        keyword = row['Keyword']
        match_row = df[df['Title'].str.contains(keyword, case=False, na=False)].head(1)
        for _, match in match_row.iterrows():
            results.append({
                'Keyword': keyword,
                'MainDiscipline': match['MainDiscipline'],
                'Title': match['Title']
            })
    return results

# Main Dashboard View
def dashboard_view(request):
    df = load_dataframe()

    model = request.GET.get('model', 'tfidf')
    discipline = request.GET.get('discipline', 'all')
    year = request.GET.get('year', 'all')

    if discipline != 'all':
        df = df[df['MainDiscipline'].astype(str).str.contains(discipline, case=False)]

    if year != 'all':
        df = df[df['CallDecisionYear'].astype(str) == year]

    keyword_matches = extract_keywords(df, model=model)

    chart_configs = [
        ('fundingChart', 'Total Funding Over Time'),
        ('institutionsChart', 'Top Funding Institutions'),
        ('disciplineChart', 'Discipline Distribution'),
        ('avgFundingChart', 'Average Funding by Year'),
        ('grantsPerYearChart', 'Grants Per Year'),
        ('topResearchersChart', 'Top 10 Researchers by Total Funding'),
        ('topInstitutionsChart', 'Top 10 Institutions by Total Funding')
    ]

    disciplines = sorted(df['MainDiscipline'].dropna().unique())
    years = sorted(df['CallDecisionYear'].dropna().unique())

    return render(request, 'index.html', {
        'keyword_matches': keyword_matches,
        'chart_configs': chart_configs,
        'disciplines': disciplines,
        'years': years
    })

# JSON view for Chart data
def get_chart_data(request):
    df = load_dataframe()
    df['Title'] = df['Title'].fillna('').astype(str)
    df['MainDiscipline'] = df['MainDiscipline'].fillna('').astype(str)

    funding_by_year = df.groupby('CallDecisionYear')['AmountGrantedAllSets'].sum().reset_index()
    discipline_distribution = df['MainDiscipline'].value_counts().head(10).reset_index()
    discipline_distribution.columns = ['MainDiscipline', 'Count']
    avg_funding = df.groupby('CallDecisionYear')['AmountGrantedAllSets'].mean().reset_index()

    top_5_institutes = df.groupby('Institute')['AmountGrantedAllSets'].sum().sort_values(ascending=False).head(5).index.tolist()
    trend_df = df[df['Institute'].isin(top_5_institutes)]
    grouped_trend = trend_df.groupby(['CallDecisionYear', 'Institute'])['AmountGrantedAllSets'].sum().reset_index()
    institution_trend = {}
    all_years = sorted(df['CallDecisionYear'].dropna().unique())
    for inst in top_5_institutes:
        yearly = grouped_trend[grouped_trend['Institute'] == inst]
        map_year = dict(zip(yearly['CallDecisionYear'], yearly['AmountGrantedAllSets']))
        institution_trend[inst] = [{'year': int(year), 'amount': map_year.get(year, 0)} for year in all_years]

    grants_per_year = df.groupby('CallDecisionYear')['GrantNumber'].count().reset_index()
    top_researchers = df.groupby('FullName')['AmountGrantedAllSets'].sum().nlargest(10).reset_index()
    top_institutions = df.groupby('Institute')['AmountGrantedAllSets'].sum().nlargest(10).reset_index()

    return JsonResponse({
        'funding_over_time': funding_by_year.to_dict(orient='records'),
        'discipline_distribution': discipline_distribution.to_dict(orient='records'),
        'avg_funding': avg_funding.to_dict(orient='records'),
        'institution_trend': institution_trend,
        'grants_per_year': {
            'labels': grants_per_year['CallDecisionYear'].tolist(),
            'data': grants_per_year['GrantNumber'].tolist()
        },
        'top_researchers': {
            'labels': top_researchers['FullName'].tolist(),
            'data': top_researchers['AmountGrantedAllSets'].tolist()
        },
        'top_institutions': {
            'labels': top_institutions['Institute'].tolist(),
            'data': top_institutions['AmountGrantedAllSets'].tolist()
        }
    })

# New AJAX view for NLP filters
@require_GET
def get_nlp_data(request):
    df = load_dataframe()
    model = request.GET.get('model', 'tfidf')
    discipline = request.GET.get('discipline', 'all')
    year = request.GET.get('year', 'all')

    if discipline != 'all':
        df = df[df['MainDiscipline'].astype(str).str.contains(discipline, case=False)]

    if year != 'all':
        df = df[df['CallDecisionYear'].astype(str) == year]

    keyword_matches = extract_keywords(df, model=model)
    return JsonResponse(keyword_matches, safe=False)

@require_GET
def get_diversity_data(request):
    df = load_dataframe()
    df['Gender'] = df['Gender'].fillna('Unknown')
    df['MainDiscipline'] = df['MainDiscipline'].fillna('Unknown')

    # --- Chart 1: Funding trend over time by gender ---
    if 'CallDecisionYear' in df.columns and 'AmountGrantedAllSets' in df.columns:
        df['CallDecisionYear'] = pd.to_numeric(df['CallDecisionYear'], errors='coerce')
        df['AmountGrantedAllSets'] = pd.to_numeric(df['AmountGrantedAllSets'], errors='coerce')
        funding_trend_df = (
            df.dropna(subset=['CallDecisionYear', 'Gender', 'AmountGrantedAllSets'])
            .groupby(['CallDecisionYear', 'Gender'])['AmountGrantedAllSets']
            .sum()
            .reset_index()
            .rename(columns={'CallDecisionYear': 'year', 'AmountGrantedAllSets': 'total'})
            .sort_values('year')
        )
        funding_trend = funding_trend_df.to_dict(orient='records')
    else:
        funding_trend = []

    # --- Chart 2: Gender distribution in a discipline ---
    pie_discipline = "Condensed Matter Physics"
    pie_df = df[df['MainDiscipline'] == pie_discipline]
    gender_distribution = pie_df['Gender'].value_counts().to_dict()

    # --- Chart 3: Funding by gender ---
    if 'AmountGrantedAllSets' in df.columns:
        funding_by_gender = (
            df.groupby('Gender')['AmountGrantedAllSets']
            .sum()
            .reset_index()
            .rename(columns={'AmountGrantedAllSets': 'total'})
            .to_dict(orient='records')
        )
    else:
        funding_by_gender = []

    return JsonResponse({
        "funding_trend": funding_trend,
        "gender_distribution": gender_distribution,
        "funding_by_gender": funding_by_gender,
        "pie_discipline": pie_discipline
    })
